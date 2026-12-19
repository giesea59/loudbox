package app.loudbox;

import android.content.Context;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.StatFs;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.Socket;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONObject;

/** Gets songs from Loudbox on the PC, over your own network: finds the PC, pairs with the code it shows, and copies the playlists you
 *  picked. The PC's side is phone/phone-server.js, which only reads. A copy that breaks off goes on where it stopped. */
final class Sync {
  static final int PORT = 43118;
  private static Sync one;
  static Sync get(Context c) { if (one == null) one = new Sync(c.getApplicationContext()); return one; }
  private final Context app; private final Handler main = new Handler(Looper.getMainLooper()); private final ExecutorService worker = Executors.newSingleThreadExecutor();
  Runnable listener; volatile boolean running, stop; volatile String message = "", now = ""; volatile int done, total; volatile long bytes, allBytes; private JSONObject pc;
  private Sync(Context c) { app = c; }
  private Library lib() { return Player.get(app).lib; }
  private String base() { return lib().prefs().getString("pc", ""); }
  private String token() { return lib().prefs().getString("token", ""); }
  boolean paired() { return !token().isEmpty(); }
  private void tell() { main.post(() -> { if (listener != null) listener.run(); }); }

  // ---------- talking to the PC ----------
  private HttpURLConnection open(String base, String path) throws Exception {
    HttpURLConnection c = (HttpURLConnection) new URL(base + path).openConnection(); c.setConnectTimeout(5000); c.setReadTimeout(20000); c.setUseCaches(false); c.setInstanceFollowRedirects(false); c.setRequestProperty("User-Agent", "LoudboxApp (" + Build.MODEL.replaceAll("[^\\w .-]", "") + ") Android " + Build.VERSION.RELEASE); return c;
  }
  /** The same, as this phone: the key goes along, so first the PC has to show that it's the one that gave it to us. */
  private HttpURLConnection mine(String base, String path) throws Exception { if (!proves(base)) throw new Exception("another PC"); HttpURLConnection c = open(base, path); c.setRequestProperty("Cookie", "loudbox_phone=" + token()); return c; }
  private static String sha(String s) throws Exception { StringBuilder o = new StringBuilder(); for (byte x : MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8))) o.append(String.format("%02x", x)); return o.toString(); }
  private String proven = ""; private long provenAt;
  private synchronized boolean proves(String base) throws Exception {
    if (!paired()) return false; if (proven.equals(base + token()) && System.currentTimeMillis() - provenAt < 300000) return true; byte[] r = new byte[16]; new SecureRandom().nextBytes(r); StringBuilder n = new StringBuilder(); for (byte x : r) n.append(String.format("%02x", x));
    String h = sha(token()); HttpURLConnection c = open(base, "/who?d=" + h.substring(0, 12) + "&n=" + n); int s = c.getResponseCode(); if (s == 404) throw new Known("unpaired"); if (s != 200 || !text(c.getInputStream()).trim().equals(sha(n + h))) return false; proven = base + token(); provenAt = System.currentTimeMillis(); return true;
  }
  private static String text(InputStream in) throws Exception { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[32768]; int n; while (in != null && (n = in.read(b)) > 0) o.write(b, 0, n); return o.toString("UTF-8"); }

  /** Every device on this phone's networks is asked whether it is a Loudbox; also works when the phone itself is the hotspot. */
  List<String> find() {
    Set<String> hosts = new HashSet<>(); final List<String> found = Collections.synchronizedList(new ArrayList<>());
    try { for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) { if (!n.isUp() || n.isLoopback()) continue; for (InetAddress a : Collections.list(n.getInetAddresses())) if (a instanceof Inet4Address && a.isSiteLocalAddress() && !n.getName().startsWith("rmnet") && !n.getName().startsWith("ccmni")) { String ip = a.getHostAddress(), net = ip.substring(0, ip.lastIndexOf('.') + 1); for (int i = 1; i < 255; i++) if (!ip.equals(net + i)) hosts.add(net + i); } } } catch (Exception e) { CrashLog.note("find", e); }
    ExecutorService pool = Executors.newFixedThreadPool(64);
    for (String h : hosts) pool.execute(() -> { try (Socket s = new Socket()) { s.connect(new InetSocketAddress(h, PORT), 700); } catch (Exception e) { return; } try { HttpURLConnection c = open("http://" + h + ":" + PORT, "/manifest.webmanifest"); if (c.getResponseCode() == 200 && text(c.getInputStream()).contains("Loudbox")) found.add("http://" + h + ":" + PORT); } catch (Exception e) { /* something else */ } });
    pool.shutdown(); try { pool.awaitTermination(9, TimeUnit.SECONDS); } catch (InterruptedException e) { /* with what there is */ } return found;
  }
  /** code: the six digits the PC shows, or the long secret from its QR code. Returns "" or what went wrong. */
  String pair(String where, String code) {
    try {
      List<String> at = new ArrayList<>(); if (where != null && !where.isEmpty()) { String w = where.trim().replaceFirst("^https?://", "").replaceAll("/.*$", ""); if (!w.matches("[0-9.]+(:\\d+)?")) return "That doesn’t look like the address your PC shows."; at.add("http://" + (w.contains(":") ? w : w + ":" + PORT)); } else at = find(); if (at.isEmpty()) return "No Loudbox was found. On the PC, click the phone button and switch on “My phone”. Both have to be on the same Wi-Fi.";
      String why = ""; for (String b : at) { HttpURLConnection c = open(b, "/pair"); c.setRequestMethod("POST"); c.setDoOutput(true); c.setRequestProperty("Content-Type", "application/json"); JSONObject o = new JSONObject(); o.put(code.length() > 8 ? "secret" : "code", code); try (OutputStream s = c.getOutputStream()) { s.write(o.toString().getBytes(StandardCharsets.UTF_8)); } boolean ok = c.getResponseCode() == 200; String t = text(ok ? c.getInputStream() : c.getErrorStream()); if (!ok) { why = new JSONObject(t).optString("message", "The PC said no."); continue; } String k = c.getHeaderField("Set-Cookie"); java.util.regex.Matcher m = java.util.regex.Pattern.compile("loudbox_phone=([0-9a-f]{64})").matcher(k == null ? "" : k); if (!m.find()) return "The PC’s answer wasn’t understood. Is Loudbox there up to date?"; lib().prefs().edit().putString("pc", b).putString("token", m.group(1)).apply(); if (!proves(b)) { forget(); return "Loudbox on your PC is too old for the app. Update it, or restart it if you just did."; } return ""; }
      return why;
    } catch (Exception e) { return "The PC couldn’t be reached. Both have to be on the same Wi-Fi."; }
  }
  void forget() { lib().prefs().edit().remove("pc").remove("token").apply(); pc = null; }
  /** What's on the PC, or an explanation. The PC's address may have changed since last time: then it is looked for again. */
  JSONObject library() throws Exception {
    for (int round = 0; ; round++) {
      try { HttpURLConnection c = mine(base(), "/library?app=1"); int r = c.getResponseCode(); if (r == 401) throw new Known("unpaired"); if (r != 200) throw new Exception("HTTP " + r); pc = new JSONObject(text(c.getInputStream())); lib().write("pc.json", pc.toString()); Links.get(app).fromPc(pc.optJSONArray("links")); return pc; }
      catch (Known e) { throw e; } catch (Exception e) { if (round > 0) throw new Known("away"); boolean ok = false; for (String b : find()) try { if (proves(b)) { lib().prefs().edit().putString("pc", b).apply(); ok = true; break; } } catch (Exception x) { /* somebody else's */ } if (!ok) throw new Known("away"); }
    }
  }
  static final class Known extends Exception { Known(String s) { super(s); } }

  // ---------- copying ----------
  void start(final Set<String> picked) { if (running) return; running = true; stop = false; message = ""; done = total = 0; bytes = allBytes = 0; now = ""; CopyService.start(app); tell(); worker.execute(() -> { try { copy(picked); } catch (Known e) { message = e.getMessage().equals("unpaired") ? "Your PC doesn’t know this phone anymore. Disconnect it here, then connect again." : "Your PC can’t be reached. Open Loudbox there, with “My phone” switched on."; } catch (Exception e) { message = e.getMessage() == null ? "The copy stopped." : e.getMessage(); CrashLog.note("copy", e); } lib().load(); running = false; main.post(() -> { Player.get(app).libraryChanged(); tell(); CopyService.stop(app); }); }); }
  private static boolean on(Set<String> picked, JSONObject t) { return picked.contains("p:" + t.optString("p")); }
  private void copy(Set<String> picked) throws Exception {
    PowerManager.WakeLock w = ((PowerManager) app.getSystemService(Context.POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "loudbox:copy"); w.acquire(6 * 3600000L); WifiManager.WifiLock f = ((WifiManager) app.getSystemService(Context.WIFI_SERVICE)).createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "loudbox:copy"); f.acquire();
    try {
      JSONObject all = library(); JSONArray t = all.getJSONArray("tracks"), keep = new JSONArray(); Set<String> keys = new HashSet<>(); JSONArray ls = all.optJSONArray("lists"); if (ls != null) for (int i = 0; i < ls.length(); i++) if (picked.contains("l:" + ls.getJSONObject(i).optString("name"))) { JSONArray k = ls.getJSONObject(i).getJSONArray("keys"); for (int j = 0; j < k.length(); j++) keys.add(k.getString(j)); }
      List<JSONObject> todo = new ArrayList<>(); Set<String> names = new HashSet<>(); long need = 0;
      for (int i = 0; i < t.length(); i++) { JSONObject x = t.getJSONObject(i); if (!on(picked, x) && !keys.contains(x.getString("k"))) continue; keep.put(x); File file = lib().songFile(x.getString("k"), x.optString("x", "mp3")); names.add(file.getName()); names.add(file.getName() + ".part"); names.add(lib().coverFile(x.getString("k")).getName()); if (!file.isFile()) { todo.add(x); need += x.optLong("s"); } }
      long room = new StatFs(app.getFilesDir().getPath()).getAvailableBytes(); if (need + 300_000_000L > room) throw new Exception(String.format(java.util.Locale.US, "That doesn’t fit: it needs %.1f GB and the phone has %.1f GB free. Pick fewer playlists.", need / 1e9, room / 1e9));
      total = todo.size(); allBytes = need; tell(); JSONObject out = new JSONObject(); out.put("tracks", keep); out.put("lists", ls == null ? new JSONArray() : ls); out.put("likes", all.optJSONArray("likes")); lib().write("library.json", out.toString());
      for (File d : new File[] { lib().songs, lib().covers }) { File[] l = d.listFiles(); if (l != null) for (File x : l) if (!names.contains(x.getName())) x.delete(); }   // what you no longer picked
      long told = 0; int bad = 0;
      for (JSONObject x : todo) {
        if (stop) { message = "Stopped. What’s here already stays."; break; } String k = x.getString("k"), q = URLEncoder.encode(k, "UTF-8").replace("+", "%20"); now = x.optString("t"); File song = lib().songFile(k, x.optString("x", "mp3")), cover = lib().coverFile(k);
        try { if (x.optInt("c") == 1 && !cover.isFile()) get("/cover/" + q, cover, false); get("/song/" + q + "?wait", song, true); bad = 0; } catch (Known e) { throw e; } catch (Exception e) { if (stop) break; CrashLog.note("song", e); if (++bad > 4) throw new Known("away"); Thread.sleep(1500); }
        done++; if (System.currentTimeMillis() - told > 8000) { told = System.currentTimeMillis(); lib().load(); tell(); }
      }
      if (message.isEmpty()) { int miss = 0; for (JSONObject x : todo) if (!lib().songFile(x.getString("k"), x.optString("x", "mp3")).isFile()) miss++; message = total == 0 ? "Everything you picked is already here." : miss == 0 ? "Done. Your music is on this phone." : "Done, but " + miss + (miss == 1 ? " song" : " songs") + " couldn’t be copied. Try again to get the rest."; }
    } finally { if (w.isHeld()) w.release(); if (f.isHeld()) f.release(); }
  }
  private void get(String path, File to, boolean count) throws Exception {
    File part = new File(to.getPath() + ".part"); long have = part.isFile() ? part.length() : 0; HttpURLConnection c = mine(base(), path); if (have > 0) c.setRequestProperty("Range", "bytes=" + have + "-"); int r = c.getResponseCode(); if (r == 401) throw new Known("unpaired"); if (r == 416) { part.delete(); throw new Exception("starting this one over"); } if (r != 200 && r != 206) throw new Exception("HTTP " + r); boolean more = r == 206; long want = c.getContentLengthLong() + (more ? have : 0), got = more ? have : 0; if (count) bytes += got; long told = 0;
    try (InputStream in = c.getInputStream(); FileOutputStream o = new FileOutputStream(part, more)) { byte[] b = new byte[131072]; int n; while ((n = in.read(b)) > 0) { if (stop) throw new Exception("stopped"); o.write(b, 0, n); got += n; if (count) { bytes += n; long t = System.currentTimeMillis(); if (t - told > 400) { told = t; tell(); } } } }
    if (want > 0 && got != want) throw new Exception("cut off"); if (!part.renameTo(to)) throw new Exception("couldn’t be saved");
  }
  JSONObject state() { JSONObject o = new JSONObject(); try { o.put("paired", paired()); o.put("running", running); o.put("message", message); o.put("now", now); o.put("done", done); o.put("total", total); o.put("bytes", bytes); o.put("all", allBytes); } catch (Exception e) { /* only numbers and text */ } return o; }
}
