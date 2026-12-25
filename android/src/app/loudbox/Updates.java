package app.loudbox;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.net.ConnectivityManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import org.json.JSONArray;
import org.json.JSONObject;

/** New versions of the app: looked for on your PC (Loudbox there hands out the app it came with) and on Loudbox's GitHub page. A new one is
 *  downloaded, checked, and put in place by Android, which only takes it if it's signed with the same key as this one. Once you have
 *  allowed Loudbox to install its updates, that happens by itself while nothing plays and the app isn't open. */
final class Updates {
  private static final String RELEASES = "https://api.github.com/repos/giesea59/loudbox/releases/latest", FILES = "https://github.com/giesea59/loudbox/releases/download/", TESTS = "https://api.github.com/repos/giesea59/loudbox/releases?per_page=30", DONE = "app.loudbox.INSTALLED";
  private static Updates one;
  static Updates get(Context c) { if (one == null) one = new Updates(c.getApplicationContext()); return one; }
  private final Context app; private final Handler main = new Handler(Looper.getMainLooper()); Runnable listener;
  private volatile String latest = "", url = "", sha = "", error = ""; private volatile long size, got; private volatile boolean busy, ready, fromPc, installing, quiet, noQuiet;
  private Updates(Context c) { app = c; }
  private android.content.SharedPreferences prefs() { return app.getSharedPreferences("loudbox", Context.MODE_PRIVATE); }
  private File file() { return new File(app.getCacheDir(), "update.apk"); }
  private void tell() { main.post(() -> { if (listener != null) listener.run(); }); }
  boolean allowed() { return app.getPackageManager().canRequestPackageInstalls(); }

  /** 2.0.0-beta.3 comes after 2.0.0-beta.2, and 2.0.0 after both. */
  static boolean newer(String a, String b) {
    if (!a.matches("\\d+\\.\\d+\\.\\d+(-beta\\.\\d+)?") || !b.matches("\\d+\\.\\d+\\.\\d+(-beta\\.\\d+)?")) return false; int[] x = parts(a), y = parts(b); for (int i = 0; i < 4; i++) if (x[i] != y[i]) return x[i] > y[i]; return false;
  }
  private static int[] parts(String v) { String[] s = v.split("-beta\\."), n = s[0].split("\\."); return new int[] { Integer.parseInt(n[0]), Integer.parseInt(n[1]), Integer.parseInt(n[2]), s.length > 1 ? Integer.parseInt(s[1]) : Integer.MAX_VALUE }; }

  /** "Loudbox Test" (build.js test) has its own builds on GitHub: pre-releases tagged test-android-7, which neither the real app nor the PC ever
   *  looks at. Gives { name, address, sha256, size } of the newest one after build mine, or null. */
  static String[] test(JSONArray l, int mine) throws Exception {
    String[] best = null; for (int i = 0; i < l.length(); i++) {
      JSONObject r = l.getJSONObject(i); String tag = r.optString("tag_name"); if (!tag.matches("test-android-\\d{1,6}") || r.optBoolean("draft")) continue; int n = Integer.parseInt(tag.substring(13)); JSONArray a = r.optJSONArray("assets"); if (n <= mine || a == null) continue;
      for (int k = 0; k < a.length(); k++) { JSONObject x = a.getJSONObject(k); String d = x.optString("digest"), w = x.optString("browser_download_url"); if (x.optString("name").equals("Loudbox-Test.apk") && d.matches("sha256:[0-9a-f]{64}") && w.startsWith(FILES + tag + "/")) { mine = n; best = new String[] { "Test " + n, w, d.substring(7), String.valueOf(x.optLong("size")) }; } }
    } return best;
  }
  /** The build in "2.2.0-beta.2 test 7". */
  static int build(String v) { return v.matches(".* test \\d{1,6}") ? Integer.parseInt(v.substring(v.lastIndexOf(' ') + 1)) : 0; }

  // ---------- looking ----------
  private static HttpURLConnection open(String u) throws Exception { HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection(); c.setConnectTimeout(6000); c.setReadTimeout(20000); c.setUseCaches(false); c.setRequestProperty("User-Agent", "Loudbox"); return c; }
  private static JSONObject json(String u) throws Exception { return new JSONObject(text(u)); }
  private static String text(String u) throws Exception { HttpURLConnection c = open(u); if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode()); try (InputStream in = c.getInputStream()) { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384]; int n; while ((n = in.read(b)) > 0 && o.size() < 2_000_000) o.write(b, 0, n); return o.toString("UTF-8"); } }
  void look(final boolean asked) {
    final boolean test = Library.test(app);
    if (busy || installing) return; final long now = System.currentTimeMillis(); if (!asked && (ready || now - prefs().getLong("updPc", 0) < 900000L)) return; busy = true; error = ""; tell();
    new Thread(() -> {
      String mine = CrashLog.version(app), best = mine, u = "", s = ""; long z = 0; boolean pc = false, heard = false;
      if (test) try { String[] t = test(new JSONArray(text(TESTS)), build(mine)); heard = true; if (t != null) { best = t[0]; u = t[1]; s = t[2]; z = Long.parseLong(t[3]); } } catch (Exception e) { /* no internet just now */ }
      String base = test ? "" : prefs().getString("pc", ""); if (!base.isEmpty()) try { JSONObject o = json(base + "/app.json"); heard = true; String v = o.optString("version"); if (newer(v, best) && o.optString("sha256").matches("[0-9a-f]{64}")) { best = v; u = base + "/Loudbox.apk"; s = o.getString("sha256"); z = o.optLong("size"); pc = true; } } catch (Exception e) { /* it's off, or an older Loudbox */ }
      prefs().edit().putLong("updPc", now).apply();
      if (!test && (asked || now - prefs().getLong("updNet", 0) > 86400000L)) try {
        JSONObject r = json(RELEASES); heard = true; prefs().edit().putLong("updNet", now).apply(); String v = r.optString("tag_name").replaceFirst("^v", ""); JSONArray a = r.optJSONArray("assets");
        if (newer(v, best) && a != null) for (int i = 0; i < a.length(); i++) { JSONObject x = a.getJSONObject(i); String d = x.optString("digest"), w = x.optString("browser_download_url"); if (x.optString("name").equals("Loudbox.apk") && d.matches("sha256:[0-9a-f]{64}") && w.startsWith(FILES)) { best = v; u = w; s = d.substring(7); z = x.optLong("size"); pc = false; } }
      } catch (Exception e) { /* no internet just now */ }
      if (u.isEmpty()) { latest = ""; ready = false; if (asked && !heard) error = test ? "GitHub couldn’t be reached." : "Neither your PC nor GitHub could be reached."; else if (asked) error = "This is the newest version."; file().delete(); busy = false; tell(); return; }
      if (!best.equals(latest)) ready = false; latest = best; url = u; sha = s; size = z; fromPc = pc; busy = false; tell();
      if (!ready && (pc || asked || !((ConnectivityManager) app.getSystemService(Context.CONNECTIVITY_SERVICE)).isActiveNetworkMetered())) load(false);   // by itself only where it costs no mobile data
    }).start();
  }
  private void load(final boolean then) {
    if (busy || url.isEmpty()) return; busy = true; got = 0; error = ""; tell();
    try {
      MessageDigest d = MessageDigest.getInstance("SHA-256"); HttpURLConnection c = open(url); if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode()); long told = 0;
      try (InputStream in = c.getInputStream(); FileOutputStream o = new FileOutputStream(file())) { byte[] b = new byte[131072]; int n; while ((n = in.read(b)) > 0) { o.write(b, 0, n); d.update(b, 0, n); got += n; if (got > 300_000_000L) throw new Exception("too big"); if (System.currentTimeMillis() - told > 400) { told = System.currentTimeMillis(); tell(); } } }
      StringBuilder h = new StringBuilder(); for (byte x : d.digest()) h.append(String.format("%02x", x)); if (!h.toString().equals(sha)) throw new Exception("not the file it should be"); ready = true;
    } catch (Exception e) { file().delete(); error = "The update couldn’t be downloaded. Try again in a moment."; CrashLog.note("update", e); }
    busy = false; tell(); if (ready && then) main.post(() -> install(false));
  }

  // ---------- putting it in place ----------
  /** The button. The first time, Android asks whether Loudbox may install apps; that page is opened, and coming back goes on. */
  void press(android.app.Activity a) {
    if (busy || installing) return; if (!ready) { if (url.isEmpty()) look(true); else new Thread(() -> load(true)).start(); return; }
    if (!allowed()) { wanted = true; try { a.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + app.getPackageName()))); } catch (Exception e) { error = "Android’s page for allowing it didn’t open. Look in Settings for “Install unknown apps”."; tell(); } return; } install(false);
  }
  private boolean wanted;
  void back() { if (wanted) { wanted = false; if (allowed()) install(false); } else look(false); }
  /** The app went to the background: a good moment, if nothing plays and nothing is being copied. */
  void away() { main.removeCallbacks(late); if (ready && Build.VERSION.SDK_INT >= 31 && !noQuiet && allowed() && prefs().getBoolean("updSelf", true)) main.postDelayed(late, 5000); }
  void here() { main.removeCallbacks(late); }
  private final Runnable late = this::quietly; private void quietly() { if (!Player.get(app).isPlaying() && !Sync.get(app).running) install(true); }
  void self(boolean on) { prefs().edit().putBoolean("updSelf", on).apply(); tell(); }

  private void install(final boolean byItself) {
    if (installing || !ready || !file().isFile()) return; installing = true; quiet = byItself; error = ""; tell();
    new Thread(() -> {
      PackageInstaller p = app.getPackageManager().getPackageInstaller(); int id = -1;
      try {
        for (PackageInstaller.SessionInfo i : p.getMySessions()) try { p.abandonSession(i.getSessionId()); } catch (Exception e) { /* already over */ }
        PackageInstaller.SessionParams q = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL); q.setAppPackageName(app.getPackageName()); q.setSize(file().length()); if (Build.VERSION.SDK_INT >= 31) q.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED); id = p.createSession(q);
        try (PackageInstaller.Session s = p.openSession(id)) {
          try (InputStream in = new FileInputStream(file()); OutputStream o = s.openWrite("Loudbox.apk", 0, file().length())) { byte[] b = new byte[131072]; int n; while ((n = in.read(b)) > 0) o.write(b, 0, n); s.fsync(o); }
          s.commit(PendingIntent.getBroadcast(app, 7, new Intent(DONE).setClass(app, Done.class), PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0)).getIntentSender());
        }
      } catch (Exception e) { if (id >= 0) try { p.abandonSession(id); } catch (Exception x) { /* gone */ } installing = false; error = "The update couldn’t be installed."; CrashLog.note("install", e); tell(); }
    }).start();
  }

  /** What Android says about the installation, and, in the new version, that it is there. */
  public static final class Done extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
      if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(i.getAction())) { new File(c.getCacheDir(), "update.apk").delete(); note(c); return; } if (!DONE.equals(i.getAction())) return;
      Updates u = get(c); int s = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
      if (s == PackageInstaller.STATUS_PENDING_USER_ACTION) {   // Android wants to ask you itself
        u.installing = false; if (u.quiet) { u.noQuiet = true; u.tell(); return; } Intent ask = i.getParcelableExtra(Intent.EXTRA_INTENT); if (ask != null) try { c.startActivity(ask.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception e) { CrashLog.note("ask", e); } u.tell(); return;
      }
      u.installing = false; if (s != PackageInstaller.STATUS_SUCCESS) { u.noQuiet = true; if (s != PackageInstaller.STATUS_FAILURE_ABORTED) u.error = "Android didn’t take the update."; CrashLog.note("installed: " + s + " " + i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE), null); } u.tell();
    }
    private static void note(Context c) {
      try {
        NotificationManager m = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE); m.createNotificationChannel(new NotificationChannel("updates", "Updates", NotificationManager.IMPORTANCE_LOW));
        m.notify(77, new Notification.Builder(c, "updates").setSmallIcon(R.drawable.bars).setContentTitle("Loudbox was updated").setContentText("Version " + CrashLog.version(c) + ". Tap to open it.").setAutoCancel(true).setContentIntent(PendingIntent.getActivity(c, 8, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE)).build());
      } catch (Exception e) { /* notifications are off */ }
    }
  }

  JSONObject state() { JSONObject o = new JSONObject(); try { o.put("version", CrashLog.version(app)); o.put("latest", latest); o.put("pc", fromPc); o.put("size", size); o.put("got", got); o.put("busy", busy); o.put("ready", ready); o.put("installing", installing); o.put("error", error); o.put("allowed", allowed()); o.put("self", prefs().getBoolean("updSelf", true)); o.put("canSelf", Build.VERSION.SDK_INT >= 31); } catch (Exception e) { /* only numbers and text */ } return o; }
}
