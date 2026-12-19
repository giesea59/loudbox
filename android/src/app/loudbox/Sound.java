package app.loudbox;

import android.content.Context;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.AudioDeviceCallback;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.media.audiofx.DynamicsProcessing;
import android.os.Build;
import android.os.Handler;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** Equalizer, headphone tuning and boost in one: Android's own sound processor on our songs, 32 narrow bands and a limiter, so it keeps
 *  working with the screen locked. The window works out a curve for each of your headphones and speakers; they are kept here, with which
 *  one you use on what the phone plays through, so the right one comes back when it's connected, window or not. */
final class Sound {
  static final int BANDS = 32;
  private final Context app; private final int session; private final AudioManager audio; private final AudioAttributes attrs; private final Handler main; private DynamicsProcessing fx; private boolean broken;
  private JSONObject curves, outs; private String pick, out = "", name = ""; Runnable changed;   // curves: one for each tuning ("" is none); outs: which one is used on which output; pick: the one in use, null before the first choice
  Sound(Context c, int session, AudioManager audio, AudioAttributes attrs, Handler main) {
    app = c; this.session = session; this.audio = audio; this.attrs = attrs; this.main = main; SharedPreferences p = prefs(); curves = object(p.getString("curves", "")); outs = object(p.getString("outs", "")); pick = p.getString("pick", null); where(); apply();
    audio.registerAudioDeviceCallback(new AudioDeviceCallback() { @Override public void onAudioDevicesAdded(AudioDeviceInfo[] d) { soon(); } @Override public void onAudioDevicesRemoved(AudioDeviceInfo[] d) { soon(); } }, main);
  }
  private SharedPreferences prefs() { return app.getSharedPreferences("loudbox", Context.MODE_PRIVATE); }
  private static JSONObject object(String s) { try { return new JSONObject(s); } catch (Exception e) { return new JSONObject(); } }
  static float edge(int i) { return (float) (30 * Math.pow(20000 / 30.0, (i + 1) / (double) BANDS)); }   // where band i ends; the window uses the same ones
  boolean works() { return !broken; }

  void curves(JSONObject all) { if (all == null) return; curves = all; prefs().edit().putString("curves", all.toString()).apply(); apply(); }
  void use(String id) { pick = id; keep(); apply(); }
  private void keep() { try { if (pick != null && !out.isEmpty()) outs.put(out, pick); } catch (Exception e) { /* only text */ } prefs().edit().putString("outs", outs.toString()).putString("pick", pick).apply(); }
  JSONObject state() { JSONObject o = new JSONObject(); try { o.put("name", name); o.put("bt", out.startsWith("b:")); o.put("pick", pick == null ? JSONObject.NULL : curves.has(pick) ? pick : ""); } catch (Exception e) { /* only text */ } return o; }

  // ---------- what the phone plays through ----------
  private final Runnable look = this::where;
  private void soon() { main.removeCallbacks(look); main.postDelayed(look, 600); main.postDelayed(look, 2500); }   // Android takes a moment to move the sound over
  private void where() {
    AudioDeviceInfo d = null; int best = 0;
    try {
      if (Build.VERSION.SDK_INT >= 33) { List<AudioDeviceInfo> l = audio.getAudioDevicesForAttributes(attrs); if (!l.isEmpty()) d = l.get(0); }
      if (d == null) for (AudioDeviceInfo x : audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) { int r = rank(x.getType()); if (r > best) { best = r; d = x; } }
    } catch (Exception e) { CrashLog.note("outputs", e); } if (d == null) return;
    String n = d.getProductName() == null ? "" : d.getProductName().toString().trim(), id; if (n.equals(Build.MODEL) || n.equals(Build.DEVICE)) n = "";
    switch (rank(d.getType())) {
      case 5: id = "b:" + n; if (n.isEmpty()) n = "Bluetooth"; break;
      case 4: id = "u:" + n; if (n.isEmpty()) n = "USB headphones"; break;
      case 3: id = "w:"; n = "Wired headphones"; break;
      case 2: id = "h:" + n; if (n.isEmpty()) n = "HDMI"; break;
      default: id = "s:"; n = "the phone’s speaker"; break;
    }
    if (id.equals(out)) return; boolean first = out.isEmpty(); out = id; name = n;
    if (outs.has(id)) { String known = outs.optString(id); if (!known.equals(pick)) { pick = known; prefs().edit().putString("pick", pick).apply(); if (!first) apply(); } } else keep();   // a new one starts with what is in use now
    if (changed != null) changed.run();
  }
  private static int rank(int type) {
    switch (type) {
      case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP: case 23: case 26: case 27: case 30: return 5;   // and hearing aids, LE headsets, LE speakers, LE broadcasts
      case AudioDeviceInfo.TYPE_USB_HEADSET: case AudioDeviceInfo.TYPE_USB_DEVICE: case AudioDeviceInfo.TYPE_USB_ACCESSORY: case AudioDeviceInfo.TYPE_DOCK: return 4;
      case AudioDeviceInfo.TYPE_WIRED_HEADPHONES: case AudioDeviceInfo.TYPE_WIRED_HEADSET: case AudioDeviceInfo.TYPE_LINE_ANALOG: return 3;
      case AudioDeviceInfo.TYPE_HDMI: case AudioDeviceInfo.TYPE_HDMI_ARC: case 29: return 2;
      case AudioDeviceInfo.TYPE_BUILTIN_SPEAKER: return 1;
      default: return 0;
    }
  }

  private void apply() {   // { on, in: dB going in, g: dB for each band }
    try {
      JSONObject o = pick == null ? null : curves.optJSONObject(pick); if (o == null) o = curves.optJSONObject("");
      if (o == null || !o.optBoolean("on")) { if (fx != null) fx.setEnabled(false); return; }
      JSONArray g = o.optJSONArray("g");
      if (fx == null) {
        DynamicsProcessing.Config.Builder b = new DynamicsProcessing.Config.Builder(DynamicsProcessing.VARIANT_FAVOR_FREQUENCY_RESOLUTION, 2, true, BANDS, false, 0, false, 0, true);
        b.setPreferredFrameDuration(10); fx = new DynamicsProcessing(0, session, b.build());
        fx.setLimiterAllChannelsTo(new DynamicsProcessing.Limiter(true, true, 0, 1, 70, 12, -1.5f, 0));
      }
      DynamicsProcessing.Eq eq = new DynamicsProcessing.Eq(true, true, BANDS);
      for (int i = 0; i < BANDS; i++) eq.setBand(i, new DynamicsProcessing.EqBand(true, edge(i), (float) Math.max(-15, Math.min(15, g == null ? 0 : g.optDouble(i, 0)))));
      fx.setPreEqAllChannelsTo(eq); fx.setInputGainAllChannelsTo((float) Math.max(-20, Math.min(12, o.optDouble("in", 0)))); fx.setEnabled(true);
    } catch (Throwable e) {   // a phone without it plays plain
      broken = true; CrashLog.note("sound", e); try { if (fx != null) fx.release(); } catch (Throwable x) { /* gone */ } fx = null;
    }
  }
}
