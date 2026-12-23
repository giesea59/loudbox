package app.loudbox;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Bitmap;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.MediaPlayer;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** Plays the music. It knows the list, what comes next, shuffle, repeat and crossfade by itself, so everything goes on with the
 *  screen locked and the app's window gone. The window only shows what state() says and calls the methods here. Main thread only. */
final class Player {
  interface Listener { void changed(); }
  private static Player one;
  static Player get(Context c) { if (one == null) one = new Player(c.getApplicationContext()); return one; }

  final Context app; final Library lib; final Sound sound; final MediaSession session;
  Listener listener; final java.util.Set<Listener> others = new java.util.HashSet<>();   // the window; and the wallpaper
  private final Handler main = new Handler(Looper.getMainLooper());
  private final AudioManager audio; private final int sessionId;
  private final AudioAttributes attrs = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build();
  private AudioFocusRequest focus; private boolean resumeOnFocus;

  // ---- the list
  private List<String> order = new ArrayList<>(), base = new ArrayList<>();
  final List<String> queue = new ArrayList<>();
  private int pos; private boolean fromQueue;
  boolean shuffle; String repeat = "off", from = "";
  int fadeSeconds = 4; boolean even = true;

  // ---- what's playing: deck is the song you hear, next the one that takes over
  private static final class Deck { MediaPlayer mp; String key; boolean ready, wantPlay; float level = 1; int startAt; }
  private Deck deck, next; private boolean nextQueued; private int nextPos; private boolean chained;
  private long fadeStart; private Deck fading; private long riseAt; private int riseMs;   // waking up: from almost nothing to full, over that long
  private boolean playing; private int failures; private long sleepAt; private Bitmap art; private String artKey = "";

  private Player(Context c) {
    app = c; lib = new Library(c); audio = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE); sessionId = audio.generateAudioSessionId(); sound = new Sound(c, sessionId, audio, attrs, main);
    session = new MediaSession(c, "Loudbox");
    session.setCallback(new MediaSession.Callback() {
      @Override public void onPlay() { play(); }
      @Override public void onPause() { pause(); }
      @Override public void onStop() { pause(); }
      @Override public void onSkipToNext() { failures = 0; skip(false); }
      @Override public void onSkipToPrevious() { prev(); }
      @Override public void onSeekTo(long p) { seek((int) p); }
    }, main);
    IntentFilter noisy = new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY);   // the headphones came off
    BroadcastReceiver r = new BroadcastReceiver() { @Override public void onReceive(Context x, Intent i) { pause(); } };
    if (android.os.Build.VERSION.SDK_INT >= 33) c.registerReceiver(r, noisy, Context.RECEIVER_NOT_EXPORTED); else c.registerReceiver(r, noisy);
    restore();
  }

  // ---------- starting things ----------
  void playList(List<String> keys, String key, String label) {
    if (keys.isEmpty()) return; base = new ArrayList<>(keys); from = label == null ? "" : label; arrange(key); fromQueue = false; failures = 0; open(order.get(pos), true, 0);
  }
  private void arrange(String key) {
    if (shuffle) { List<String> rest = new ArrayList<>(base); if (key != null) rest.remove(key); Collections.shuffle(rest); if (key != null) rest.add(0, key); order = rest; pos = 0; }
    else { order = new ArrayList<>(base); pos = key == null ? 0 : Math.max(0, order.indexOf(key)); }
  }
  private Deck make(String key, boolean go, int at) {
    final Deck d = new Deck(); d.key = key; d.wantPlay = go; d.startAt = at; final Library.Song s = lib.song(key); if (s == null) return null;
    final MediaPlayer mp = d.mp = new MediaPlayer();
    try {
      mp.setAudioAttributes(attrs); mp.setAudioSessionId(sessionId); mp.setWakeMode(app, PowerManager.PARTIAL_WAKE_LOCK);
      if (s.uri != null) mp.setDataSource(app, s.uri); else mp.setDataSource(s.file.getPath());
      mp.setOnPreparedListener(m -> { if (d.mp != m) return; d.ready = true; if (d.startAt > 0) m.seekTo(d.startAt); volume(d); if (d == deck && d.wantPlay) begin(d); if (d == deck) changed(); });
      mp.setOnCompletionListener(m -> { if (d.mp == m) ended(d); });
      mp.setOnErrorListener((m, a, b) -> { if (d.mp == m) failed(d); return true; });
      mp.prepareAsync();
    } catch (Exception e) { drop(d); return null; }
    return d;
  }
  private static void drop(Deck d) { if (d == null || d.mp == null) return; MediaPlayer m = d.mp; d.mp = null; try { m.reset(); } catch (Exception e) { /* already gone */ } m.release(); }
  private void dropNext() { if (next != null) { if (chained && deck != null && deck.mp != null) try { deck.mp.setNextMediaPlayer(null); } catch (Exception e) { /* it had ended */ } drop(next); } next = null; chained = false; }

  private void open(String key, boolean go, int at) {   // this song, now
    dropNext(); drop(fading); fading = null; drop(deck); deck = make(key, go, at);
    if (deck == null) { playing = false; if (go) failedSkip(); changed(); return; }
    if (go) { playing = true; Service.start(app); } changed();
  }
  private void begin(Deck d) { begin(d, 8); }
  private void begin(final Deck d, final int tries) {   // from the lock screen, Android only lets us play once the service has come up: ask again for a moment
    if (d != deck || !playing || d.mp == null) return; bitHeld = false; bitStop(); if (!gain()) { if (tries > 0) { main.postDelayed(() -> begin(d, tries - 1), 250); return; } playing = false; changed(); return; }
    try { d.mp.start(); } catch (IllegalStateException e) { failed(d); return; } tick(); }
  private void volume(Deck d) {
    if (d == null || d.mp == null) return; float v = d.level * rise(); Library.Song s = lib.song(d.key);
    if (even && s != null && s.loud < 0) v *= (float) Math.min(1, Math.pow(10, (-14 - s.loud) / 20)); try { d.mp.setVolume(v, v); } catch (IllegalStateException e) { /* between states */ }
  }

  private float rise() { if (riseMs == 0) return 1; float u = (System.currentTimeMillis() - riseAt) / (float) riseMs; if (u >= 1) { riseMs = 0; return 1; } return Math.max(.0004f, u * u); }

  // ---------- waking up (Wake) ----------
  void wake(List<String> keys, String label, int ms) {
    sleepAt = 0; failures = 0; riseAt = System.currentTimeMillis(); riseMs = Math.max(1, ms); List<String> have = new ArrayList<>(); for (String k : keys) if (lib.song(k) != null) have.add(k);
    if (have.isEmpty() && deck == null && order.isEmpty()) have = lib.keys(); if (have.isEmpty()) { volume(deck); play(); return; } Collections.shuffle(have); playList(have, have.get(0), label);
  }
  void settle() { if (riseMs == 0) return; float u = Math.min(1, (System.currentTimeMillis() - riseAt) / (float) riseMs); riseMs = 3000; riseAt = System.currentTimeMillis() - (long) (u * riseMs); }   // you're up: the rest of the way in a moment
  boolean heard() { try { return deck != null && deck.ready && deck.mp != null && deck.mp.isPlaying(); } catch (IllegalStateException e) { return false; } }

  // ---------- a few seconds of any song (Name that song): on a player of its own; what was on waits where it is, and comes back with bitDone ----------
  interface Heard { void is(boolean ok); }
  private MediaPlayer bit; private String bitKey = ""; private boolean bitReady, bitHeld; private int bitRun; private final Runnable bitEnd = this::bitStop;
  void bit(String key, final int at, final int ms, final Heard heard) {
    final Library.Song s = lib.song(key); if (s == null) { heard.is(false); return; }
    boolean was = playing || bitHeld; if (playing) hold(); else bitStop(); bitHeld = was; final int run = ++bitRun; if (!gain()) { heard.is(false); return; }
    if (bit != null && bitReady && bitKey.equals(key)) { bitFrom(s, at, ms, run, heard); return; } bitDrop(); bitKey = key; final MediaPlayer mp = bit = new MediaPlayer();
    try {
      mp.setAudioAttributes(attrs); mp.setAudioSessionId(sessionId); if (s.uri != null) mp.setDataSource(app, s.uri); else mp.setDataSource(s.file.getPath());
      mp.setOnPreparedListener(m -> { if (bit != m) return; bitReady = true; if (run == bitRun) bitFrom(s, at, ms, run, heard); else heard.is(false); });
      mp.setOnErrorListener((m, a, b) -> { if (bit == m) { boolean starting = !bitReady; bitDrop(); if (starting) heard.is(false); } return true; }); mp.prepareAsync();
    } catch (Exception e) { bitDrop(); heard.is(false); }
  }
  private void bitFrom(final Library.Song s, final int at, final int ms, final int run, final Heard heard) {
    try {
      bit.setOnSeekCompleteListener(m -> {
        if (bit != m) return; m.setOnSeekCompleteListener(null); if (run != bitRun) { heard.is(false); return; } float v = even && s.loud < 0 ? (float) Math.min(1, Math.pow(10, (-14 - s.loud) / 20)) : 1;
        try { m.setVolume(v, v); m.start(); } catch (IllegalStateException e) { heard.is(false); return; } if (ms > 0) main.postDelayed(bitEnd, ms); heard.is(true); });
      bit.seekTo(Math.max(0, Math.min(at, bit.getDuration() - 500)), MediaPlayer.SEEK_CLOSEST);
    } catch (IllegalStateException e) { bitDrop(); heard.is(false); }
  }
  void bitStop() { bitRun++; main.removeCallbacks(bitEnd); if (bit != null && bitReady) try { if (bit.isPlaying()) bit.pause(); } catch (IllegalStateException e) { /* between states */ } }
  void bitRate(float r) { r = Math.max(.25f, Math.min(4, r)); try { if (bit != null && bitReady && bit.isPlaying()) bit.setPlaybackParams(bit.getPlaybackParams().setSpeed(r).setPitch(r)); } catch (Exception e) { /* it stays at its own speed */ } }
  private void bitDrop() { main.removeCallbacks(bitEnd); MediaPlayer m = bit; bit = null; bitReady = false; bitKey = ""; if (m != null) { try { m.reset(); } catch (Exception e) { /* already gone */ } m.release(); } }
  void bitDone() { bitStop(); bitDrop(); boolean was = bitHeld; bitHeld = false; if (was && !playing) play(); }

  // ---------- buttons ----------
  void toggle() { if (playing) pause(); else play(); }
  void play() {
    if (deck == null) { if (!order.isEmpty()) open(order.get(Math.min(pos, order.size() - 1)), true, 0); return; }
    playing = true; deck.wantPlay = true; Service.start(app); if (deck.ready) begin(deck); changed();
  }
  void pause() { resumeOnFocus = false; bitHeld = false; hold(); if (riseMs != 0) { riseMs = 0; volume(deck); } Wake.paused(app); if (focus != null) audio.abandonAudioFocusRequest(focus); }
  private void hold() { bitStop(); playing = false; endFade(); if (deck != null) { deck.wantPlay = false; if (deck.ready && deck.mp != null) try { deck.mp.pause(); } catch (IllegalStateException e) { /* not started */ } } remember(); changed(); }
  void seek(int ms) { if (deck == null || !deck.ready) return; endFade(); dropNext(); try { deck.mp.seekTo(Math.max(0, ms), MediaPlayer.SEEK_CLOSEST); } catch (IllegalStateException e) { return; } main.postDelayed(this::changed, 120); }
  int at() { try { return deck == null || deck.mp == null ? 0 : deck.ready ? deck.mp.getCurrentPosition() : deck.startAt; } catch (IllegalStateException e) { return 0; } }
  int duration() { try { if (deck != null && deck.ready && deck.mp != null) return deck.mp.getDuration(); } catch (IllegalStateException e) { /* below */ } Library.Song s = deck == null ? null : lib.song(deck.key); return s == null ? 0 : s.seconds * 1000; }
  String key() { return deck == null ? null : deck.key; }
  boolean isPlaying() { return playing; }

  // ---------- what comes next ----------
  private String peek(boolean wrap) {   // sets nextQueued and nextPos
    while (!queue.isEmpty() && lib.song(queue.get(0)) == null) queue.remove(0); if (!queue.isEmpty()) { nextQueued = true; return queue.get(0); }
    nextQueued = false; for (int i = pos + 1; i < order.size(); i++) if (lib.song(order.get(i)) != null) { nextPos = i; return order.get(i); }
    if (wrap) for (int i = 0; i < order.size(); i++) if (lib.song(order.get(i)) != null) { nextPos = i; return order.get(i); } return null;
  }
  private void take() { if (nextQueued) { if (!queue.isEmpty()) queue.remove(0); fromQueue = true; } else { pos = nextPos; fromQueue = false; } }
  void skip(boolean auto) {
    if (auto && repeat.equals("one") && deck != null) { open(deck.key, true, 0); return; }
    String k = peek(!auto || repeat.equals("all")); if (k == null) { if (deck != null) open(deck.key, false, 0); hold(); return; } take(); open(k, true, 0);
  }
  void prev() { if (at() > 4000 || order.isEmpty()) { seek(0); return; } int i = fromQueue ? pos : pos - 1; while (i >= 0 && lib.song(order.get(i)) == null) i--; if (i < 0) { seek(0); return; } pos = i; fromQueue = false; open(order.get(i), true, 0); }
  private void ended(Deck d) {
    if (d == fading) { drop(d); fading = null; return; } if (d != deck) return;
    if (sleepAt == -1) { sleepAt = 0; open(d.key, false, 0); hold(); return; }   // "after this song"
    if (chained && next != null) { drop(deck); deck = next; next = null; chained = false; take(); failures = 0; remember(); changed(); tick(); return; }
    skip(true);
  }
  private void failed(Deck d) { if (d == next) { dropNext(); return; } if (d == fading) { drop(d); fading = null; return; } if (d == deck) { drop(d); failedSkip(); } }
  private void failedSkip() { if (++failures > 5) { hold(); return; } main.post(() -> skip(false)); }

  // ---------- a few times a second while it plays: have the next song ready, fade into it ----------
  private final Runnable ticker = this::tick;
  private void tick() {
    main.removeCallbacks(ticker); if (!playing || deck == null || !deck.ready) return; long now = System.currentTimeMillis();
    if (sleepAt > 0) { long left = sleepAt - now; if (left <= 0) { sleepAt = 0; deck.level = 1; pause(); volume(deck); return; } if (left < 30000 && fading == null) { deck.level = left / 30000f; volume(deck); } }
    if (riseMs != 0 && fading == null) volume(deck);
    int at = at(), dur = duration(), left = dur - at; if (at > 3000) failures = 0;
    if (fading != null) {
      float u = Math.min(1, (now - fadeStart) / (fadeSeconds * 1000f)); fading.level = (float) Math.cos(u * Math.PI / 2); deck.level = (float) Math.sin(u * Math.PI / 2); volume(fading); volume(deck); if (u >= 1) endFade();
    } else if (dur > 20000 && sleepAt != -1 && !repeat.equals("one")) {
      if (next == null && left < 14000 && left > 600) { String k = peek(repeat.equals("all")); if (k != null) { next = make(k, false, 0); if (next != null) next.level = fadeSeconds > 0 ? 0 : 1; } }
      if (next != null && next.ready && !chained && fadeSeconds == 0) try { deck.mp.setNextMediaPlayer(next.mp); chained = true; } catch (Exception e) { /* then it starts a moment later, when this one ends */ }
      if (next != null && next.ready && fadeSeconds > 0 && left <= fadeSeconds * 1000) { fading = deck; deck = next; next = null; take(); fadeStart = now; try { deck.mp.start(); } catch (IllegalStateException e) { failed(deck); return; } remember(); changed(); }
    }
    main.postDelayed(ticker, fading != null ? 40 : 250);
  }
  private void endFade() { if (fading != null) { drop(fading); fading = null; } if (deck != null) { deck.level = 1; volume(deck); } }

  // ---------- other sounds on the phone ----------
  private boolean gain() {
    if (focus == null) focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(attrs).setOnAudioFocusChangeListener(f -> {
      if (f == AudioManager.AUDIOFOCUS_LOSS) { resumeOnFocus = false; hold(); } else if (f == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) { boolean was = playing; hold(); resumeOnFocus = was; } else if (f == AudioManager.AUDIOFOCUS_GAIN && resumeOnFocus) { resumeOnFocus = false; play(); }
    }, main).build();
    return audio.requestAudioFocus(focus) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
  }

  // ---------- settings and the list, from the window ----------
  void setShuffle(boolean on) { shuffle = on; if (!order.isEmpty()) { String k = pos < order.size() ? order.get(pos) : null; arrange(k); } dropNext(); remember(); changed(); }
  void setRepeat(String r) { repeat = r; dropNext(); remember(); changed(); }
  void setFade(int s) { fadeSeconds = Math.max(0, Math.min(12, s)); dropNext(); remember(); changed(); }
  void setEven(boolean on) { even = on; volume(deck); remember(); changed(); }
  void setSleep(int minutes) { sleepAt = minutes < 0 ? -1 : minutes == 0 ? 0 : System.currentTimeMillis() + minutes * 60000L; if (deck != null && fading == null) { deck.level = 1; volume(deck); } changed(); }
  void add(String k, boolean first) { if (first) queue.add(0, k); else queue.add(k); dropNext(); if (deck == null) { List<String> l = new ArrayList<>(); l.add(k); queue.remove(k); playList(l, k, ""); } remember(); changed(); }
  void remove(int i, boolean queued) { if (queued) { if (i < queue.size()) queue.remove(i); } else { int j = pos + 1 + i; if (j < order.size()) base.remove(order.remove(j)); } dropNext(); remember(); changed(); }
  void jump(int i, boolean queued) { if (queued) { for (int k = 0; k < i && !queue.isEmpty(); k++) queue.remove(0); if (queue.isEmpty()) return; String k = queue.remove(0); fromQueue = true; open(k, true, 0); } else { int j = pos + 1 + i; if (j >= order.size()) return; pos = j; fromQueue = false; open(order.get(j), true, 0); } }
  void libraryChanged() { if (deck != null && lib.song(deck.key) == null) { drop(deck); deck = null; playing = false; } dropNext(); changed(); }

  JSONObject state() {
    JSONObject o = new JSONObject();
    try {
      o.put("k", key()); o.put("playing", playing); o.put("at", at() / 1000.0); o.put("dur", duration() / 1000.0); o.put("shuffle", shuffle); o.put("repeat", repeat); o.put("from", fromQueue ? "Added by you" : from); o.put("fade", fadeSeconds); o.put("even", even);
      o.put("sleep", sleepAt == -1 ? -1 : sleepAt == 0 ? 0 : Math.max(1, (sleepAt - System.currentTimeMillis()) / 60000 + 1)); o.put("queue", new JSONArray(queue)); int a = Math.min(order.size(), pos + 1), b = Math.min(order.size(), a + 60); o.put("next", new JSONArray(order.subList(a, b))); o.put("more", order.size() - b);
    } catch (Exception e) { /* only numbers and text in there */ }
    return o;
  }

  // ---------- the lock screen, headphones, car, watch ----------
  private PowerManager.WakeLock awake;   // ours, because Android's own player lets go of its between two songs
  private void changed() {
    if (awake == null) { awake = ((PowerManager) app.getSystemService(Context.POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "loudbox:play"); awake.setReferenceCounted(false); } if (playing) awake.acquire(3 * 3600000L); else if (awake.isHeld()) awake.release();
    Library.Song s = deck == null ? null : lib.song(deck.key); session.setActive(s != null);
    if (s != null) {
      if (!s.key.equals(artKey)) { artKey = s.key; art = lib.cover(s.key, 512); MediaMetadata.Builder m = new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE, s.title).putString(MediaMetadata.METADATA_KEY_ARTIST, s.artist).putString(MediaMetadata.METADATA_KEY_ALBUM, s.album).putLong(MediaMetadata.METADATA_KEY_DURATION, duration()); if (art != null) m.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, art); session.setMetadata(m.build()); }
      session.setPlaybackState(new PlaybackState.Builder().setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_SEEK_TO | PlaybackState.ACTION_STOP).setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, at(), playing ? 1 : 0).build());
    }
    Service.refresh(app); if (listener != null) listener.changed(); for (Listener l : new ArrayList<>(others)) l.changed();
  }
  Bitmap art() { return art; }

  // ---------- where you stopped ----------
  private void remember() {
    try { JSONObject o = new JSONObject(); o.put("order", new JSONArray(order)); o.put("base", new JSONArray(base)); o.put("queue", new JSONArray(queue)); o.put("pos", pos); o.put("k", key()); o.put("at", at()); o.put("shuffle", shuffle); o.put("repeat", repeat); o.put("from", from); o.put("fade", fadeSeconds); o.put("even", even); o.put("fq", fromQueue); lib.write("player.json", o.toString()); } catch (Exception e) { /* it just starts fresh next time */ }
  }
  private static List<String> strings(JSONArray a) { List<String> l = new ArrayList<>(); if (a != null) for (int i = 0; i < a.length(); i++) l.add(a.optString(i)); return l; }
  private void restore() {
    String t = lib.read("player.json"); if (t == null) return;
    try { JSONObject o = new JSONObject(t); order = strings(o.optJSONArray("order")); base = strings(o.optJSONArray("base")); queue.addAll(strings(o.optJSONArray("queue"))); pos = Math.max(0, Math.min(o.optInt("pos"), Math.max(0, order.size() - 1))); shuffle = o.optBoolean("shuffle"); repeat = o.optString("repeat", "off"); from = o.optString("from"); fadeSeconds = o.optInt("fade", 4); even = o.optBoolean("even", true); fromQueue = o.optBoolean("fq"); String k = o.optString("k", ""); if (!k.isEmpty() && lib.song(k) != null) { deck = make(k, false, o.optInt("at")); } } catch (Exception e) { /* it just starts fresh */ }
  }
}
