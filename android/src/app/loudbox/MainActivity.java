package app.loudbox;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.ImageDecoder;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.ValueCallback;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

/** The window: the app's pages (assets/www) in Android's own browser view. Pages, songs and covers are handed to it from the phone under
 *  one made-up address; nothing in here goes online. The pages talk to the player through "Native" and hear back through onNative(). */
public final class MainActivity extends Activity {
  private static final String HOME = Pages.HOME;
  private WebView web; private final Handler main = new Handler(Looper.getMainLooper()); private boolean loaded;
  private Player player; private Sync sync; private Links links; private Updates updates; private int[] edges = new int[4];

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b); CrashLog.install(this); String crash = CrashLog.take(this); if (crash != null) sorry(crash); else begin();
  }
  private void sorry(final String text) {
    LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); l.setPadding(48, 140, 48, 140); l.setBackgroundColor(0xFF1C1833);
    TextView t = new TextView(this); t.setTextColor(0xFFF3EEE7); t.setTextSize(16); t.setText("Loudbox crashed last time. The text below says where; send it along and it can be fixed."); TextView c = new TextView(this); c.setTextColor(0xFFABA5C8); c.setTextSize(11); c.setTextIsSelectable(true); c.setText(text); ScrollView s = new ScrollView(this); s.addView(c);
    Button copy = new Button(this), go = new Button(this); copy.setText("Copy it"); go.setText("Open Loudbox"); copy.setOnClickListener(v -> { clip(text); copy.setText("Copied"); }); go.setOnClickListener(v -> begin()); l.addView(t); l.addView(copy); l.addView(go); l.addView(s); setContentView(l);
  }
  private void clip(String t) { ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("Loudbox", t)); }

  private void begin() {
    try { if (Build.VERSION.SDK_INT >= 33) registerReceiver(dark, new IntentFilter(Intent.ACTION_SCREEN_OFF), Context.RECEIVER_NOT_EXPORTED); else registerReceiver(dark, new IntentFilter(Intent.ACTION_SCREEN_OFF)); } catch (Exception e) { CrashLog.note("screen off", e); }
    player = Player.get(this); sync = Sync.get(this); links = Links.get(this); links.listener = () -> tell("links", links.state()); updates = Updates.get(this); updates.listener = () -> tell("update", updates.state());
    if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false); if (Build.VERSION.SDK_INT < 35) { getWindow().setStatusBarColor(Color.TRANSPARENT); getWindow().setNavigationBarColor(Color.TRANSPARENT); } if (Build.VERSION.SDK_INT >= 29) getWindow().setNavigationBarContrastEnforced(false);
    front(); Wake.listener = () -> main.post(() -> { front(); tell("wake", Wake.state(this)); });
    web = new WebView(this); web.setBackgroundColor(Wake.ringing ? 0xFF000000 : 0xFF1C1833); web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100); s.setUserAgentString(s.getUserAgentString() + " LoudboxApp/" + CrashLog.version(this));
    web.setWebViewClient(new Shown());
    web.setWebChromeClient(new WebChromeClient() { @Override public boolean onConsoleMessage(ConsoleMessage m) { if (m.messageLevel() == ConsoleMessage.MessageLevel.ERROR || m.messageLevel() == ConsoleMessage.MessageLevel.WARNING) CrashLog.note("page " + String.valueOf(m.sourceId()).replace(HOME, "") + ":" + m.lineNumber() + " " + m.message(), null); return true; }
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {   // a game asking for a picture (the hoop shot's emblem)
        if (files != null) files.onReceiveValue(null); files = cb; try { startActivityForResult(p.createIntent(), 4); return true; } catch (Exception e) { files = null; tell("toast", obj("text", "This phone has no app to choose a file with.")); return false; } } });
    web.addJavascriptInterface(new Bridge(), "Native"); setContentView(web);
    web.setOnApplyWindowInsetsListener((v, i) -> {
      if (Build.VERSION.SDK_INT >= 30) { Insets x = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()), k = i.getInsets(WindowInsets.Type.ime()); edges = new int[] { x.top, x.right, Math.max(x.bottom, k.bottom), x.left }; }
      else edges = new int[] { i.getSystemWindowInsetTop(), i.getSystemWindowInsetRight(), i.getSystemWindowInsetBottom(), i.getSystemWindowInsetLeft() };
      insets(); return i;
    });
    if (Build.VERSION.SDK_INT >= 33 && !backs) { backs = true; getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back); }
    player.listener = () -> tell("state", player.state()); player.sound.changed = () -> tell("out", player.sound.state()); sync.listener = () -> { tell("sync", sync.state()); if (!sync.running || System.currentTimeMillis() - libAt > 7000) { libAt = System.currentTimeMillis(); tell("lib", player.lib.describe()); } };
    web.loadUrl(HOME + "index.html");
  }
  private long libAt; private boolean backs;
  // over the lock screen: Now Playing if you want it there, and the morning while it rings (that one also turns the screen on)
  private void front() { boolean w = Wake.ringing; setShowWhenLocked(overLock || w); setTurnScreenOn(w); if (w) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else if (morning) getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); morning = w; }
  private boolean morning; @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); front(); if (web != null) tell("wake", Wake.state(this)); }

  // ---------- the PC ----------
  private void pair(final String where, final String code) { new Thread(() -> { String r = sync.pair(where, code); tell("paired", obj("error", r)); if (r.isEmpty()) { tell("sync", sync.state()); pcLibrary(); } }).start(); }
  private void pcLibrary() {
    new Thread(() -> { try { tell("pc", sync.library()); } catch (Sync.Known e) { tell("sync", sync.state()); tell("pcfail", obj("why", e.getMessage())); } catch (Exception e) { tell("pcfail", obj("why", "away")); } }).start();
  }

  // ---------- telling the pages ----------
  private static JSONObject obj(String k, Object v) { JSONObject o = new JSONObject(); try { o.put(k, v); } catch (Exception e) { /* text */ } return o; }
  private void tell(String type, JSONObject data) { final String s = "onNative(" + JSONObject.quote(type) + "," + data.toString().replace(" ", " ").replace(" ", " ") + ")"; main.post(() -> { if (web != null && loaded) web.evaluateJavascript(s, null); }); }
  // the screen going off: the page puts Now Playing up front, so that's what the lock screen shows
  private ValueCallback<Uri[]> files;
  private boolean overLock; private final BroadcastReceiver dark = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { if (overLock) tell("dark", new JSONObject()); } };
  private void wall() { JSONObject o = obj("can", Wall.can(this)); try { o.put("on", Wall.on(this)); } catch (Exception e) { return; } tell("wall", o); }
  private void insets() { float d = getResources().getDisplayMetrics().density; JSONObject o = new JSONObject(); try { o.put("t", edges[0] / d); o.put("r", edges[1] / d); o.put("b", edges[2] / d); o.put("l", edges[3] / d); } catch (Exception e) { return; } tell("insets", o); }
  private void back() { if (web == null || !loaded) { moveTaskToBack(true); return; } web.evaluateJavascript("onBack()", r -> { if (!"true".equals(r)) moveTaskToBack(true); }); }
  @Override public void onBackPressed() { back(); }
  @Override protected void onStart() { super.onStart(); if (web != null) { web.onResume(); if (loaded) { tell("state", player.state()); tell("wake", Wake.state(this)); tell("sync", sync.state()); wall(); updates.here(); updates.back(); } } }
  @Override protected void onStop() { super.onStop(); if (web != null) web.onPause(); if (updates != null) updates.away(); }
  @Override protected void onDestroy() { super.onDestroy(); try { unregisterReceiver(dark); } catch (Exception e) { /* never registered */ } Wake.listener = null; if (player != null) { player.listener = null; player.sound.changed = null; } if (sync != null) sync.listener = null; if (links != null) links.listener = null; if (updates != null) updates.listener = null; if (web != null) { WebView w = web; web = null; w.destroy(); } }
  @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) { if (code != 2) return; boolean ok = r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED; phoneMusic(ok); if (!ok) tell("toast", obj("text", "Without permission, Loudbox can’t see the music on this phone.")); }
  private void phoneMusic(boolean on) { player.lib.usePhone = on; player.lib.prefs().edit().putBoolean("phoneMusic", on).apply(); new Thread(() -> { player.lib.load(); main.post(() -> { player.libraryChanged(); tell("lib", player.lib.describe()); }); }).start(); }

  // ---------- what the pages ask for ----------
  private final class Bridge {
    @JavascriptInterface public String kept() { return player.lib.prefs().getString("window", ""); }   // what the window remembers: the set, your speakers, what you like
    @JavascriptInterface public void send(final String json) { main.post(() -> { try { act(new JSONObject(json)); } catch (Exception e) { CrashLog.note("bridge " + json.substring(0, Math.min(60, json.length())), e); } }); }
  }
  @Override protected void onActivityResult(int code, int result, Intent data) {   // your own background picture: a copy of it, no bigger than a screen needs
    super.onActivityResult(code, result, data); if (code == 4) { if (files != null) files.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data)); files = null; return; } if (code != 3 || result != RESULT_OK || data == null || data.getData() == null) return; final Uri u = data.getData();
    new Thread(() -> {
      try {
        Bitmap b = ImageDecoder.decodeBitmap(ImageDecoder.createSource(getContentResolver(), u), (d, i, s) -> { d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE); float k = 2200f / Math.max(i.getSize().getWidth(), i.getSize().getHeight()); if (k < 1) d.setTargetSize(Math.max(1, Math.round(i.getSize().getWidth() * k)), Math.max(1, Math.round(i.getSize().getHeight() * k))); });
        java.io.File t = new java.io.File(getFilesDir(), "mine.new"); try (FileOutputStream o = new FileOutputStream(t)) { b.compress(Bitmap.CompressFormat.JPEG, 90, o); } if (!t.renameTo(Pages.mine(this))) throw new java.io.IOException("rename"); tell("pic", obj("v", System.currentTimeMillis() / 1000));
      } catch (Throwable e) { CrashLog.note("picture", e); tell("toast", obj("text", "That picture can’t be opened.")); }
    }).start();
  }
  private static List<String> strings(JSONArray a) { List<String> l = new ArrayList<>(); if (a != null) for (int i = 0; i < a.length(); i++) l.add(a.optString(i)); return l; }
  private void act(JSONObject m) {
    switch (m.optString("do")) {
      case "hello": loaded = true; wall(); insets(); tell("about", about()); tell("out", player.sound.state()); tell("lib", player.lib.describe()); tell("state", player.state()); tell("sync", sync.state()); tell("update", updates.state()); tell("links", links.state()); tell("wake", Wake.state(this)); wall(); main.postDelayed(() -> updates.look(false), 4000); break;
      case "update": updates.press(this); break;
      case "look": updates.look(true); break;
      case "updself": updates.self(m.optBoolean("on")); break;
      case "play": ask(); player.playList(strings(m.optJSONArray("keys")), m.isNull("key") ? null : m.optString("key"), m.optString("from")); break;
      case "toggle": ask(); player.toggle(); break;
      case "next": player.skip(false); break;
      case "prev": player.prev(); break;
      case "seek": player.seek((int) (m.optDouble("at") * 1000)); break;
      case "shuffle": player.setShuffle(m.optBoolean("on")); break;
      case "repeat": player.setRepeat(m.optString("how")); break;
      case "fade": player.setFade(m.optInt("s")); break;
      case "even": player.setEven(m.optBoolean("on")); break;
      case "sleep": player.setSleep(m.optInt("min")); break;
      case "wake": if (m.optBoolean("on")) ask(); Wake.set(this, m); break;
      case "wakeup": switch (m.optString("how")) { case "up": Wake.up(this); break; case "more": Wake.more(this); break; case "stop": Wake.stop(this); break; case "test": ask(); Wake.test(this); break; default: break; } break;
      case "add": player.add(m.optString("k"), m.optBoolean("first")); break;
      case "remove": player.remove(m.optInt("i"), m.optBoolean("queued")); break;
      case "jump": player.jump(m.optInt("i"), m.optBoolean("queued")); break;
      case "sound": player.sound.curves(m.optJSONObject("all")); break;
      case "tune": player.sound.use(m.optString("id")); break;
      case "keep": player.lib.prefs().edit().putString("window", m.optString("text")).apply(); Wall.kept(); break;
      case "wallpaper": if (!Wall.choose(this)) tell("toast", obj("text", "This phone doesn’t offer moving wallpapers.")); break;
      case "overlock": overLock = m.optBoolean("on"); front(); break;
      case "log": CrashLog.note("page: " + m.optString("text"), null); break;
      case "pickpic": try { startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE), 3); } catch (Exception e) { tell("toast", obj("text", "This phone has no app to choose a picture with.")); } break;
      case "bit": switch (m.optString("how")) { case "play": final int n = m.optInt("n"); player.bit(m.optString("k"), (int) (m.optDouble("at", 0) * 1000), (int) (m.optDouble("secs", 0) * 1000), ok -> { JSONObject o = obj("n", n); try { o.put("ok", ok); } catch (Exception e) { return; } tell("bit", o); }); break; case "stop": player.bitStop(); break; case "rate": player.bitRate((float) m.optDouble("r", 1)); break; case "done": player.bitDone(); break; default: break; } break;
      case "awake": if (m.optBoolean("on")) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); break;
      case "pair": pair(m.optString("where"), m.optString("code")); break;
      case "forget": sync.forget(); tell("sync", sync.state()); break;
      case "pc": pcLibrary(); break;
      case "copy": ask(); sync.start(new HashSet<>(strings(m.optJSONArray("what")))); break;
      case "stopcopy": sync.stop = true; break;
      case "links": ask(); links.update(m.has("url") ? new HashSet<>(java.util.Collections.singletonList(m.optString("url"))) : null); break;
      case "stoplinks": links.halt(); break;
      case "addlink": { String r = links.add(m.optString("name"), m.optString("url")); tell("linkadded", obj("error", r)); if (r.isEmpty() && m.optBoolean("go")) { ask(); links.update(new HashSet<>(java.util.Collections.singletonList(m.optString("url").trim()))); } break; }
      case "droplink": links.remove(m.optString("url"), m.optBoolean("songs")); break;
      case "phone": if (!m.optBoolean("on")) phoneMusic(false); else if (player.lib.allowed()) phoneMusic(true); else requestPermissions(new String[] { Library.permission() }, 2); break;
      case "copytext": clip(m.optString("text")); break;
      case "notes": tell("notes", obj("text", about().optString("text") + "\n" + web.getSettings().getUserAgentString() + "\nPlays through: " + player.sound.state() + "\n" + m.optString("text") + "\n" + CrashLog.notes)); break;
      default: break;
    }
  }
  private JSONObject about() { JSONObject o = obj("version", CrashLog.version(this)); try { o.put("text", "Loudbox " + CrashLog.version(this) + ", " + Build.MODEL + ", Android " + Build.VERSION.RELEASE); o.put("sound", player.sound.works()); } catch (Exception e) { /* text */ } return o; }
  private boolean asked;
  private void ask() { if (!asked && Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) { asked = true; requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, 1); } }

  // ---------- the pages themselves: see Pages ----------
  private final class Shown extends Pages {
    Shown() { super(MainActivity.this, player.lib); }
    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) { if (q.getUrl().toString().startsWith(HOME)) return false; if ("https".equals(q.getUrl().getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, q.getUrl())); } catch (Exception e) { /* nothing can open it */ } return true; }
    @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {   // the pages ran out of memory: start them again, the music plays on
      CrashLog.note("the page was ended by Android", null); loaded = false; web = null; setContentView(new LinearLayout(MainActivity.this)); v.destroy(); main.post(() -> { if (!isFinishing()) begin(); }); return true;
    }
  }
}
