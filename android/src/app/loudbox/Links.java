package app.loudbox;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.StatFs;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import org.json.JSONArray;
import org.json.JSONObject;

/** Playlists from their links, the way "Update library" does it on the PC, without the PC: yt-dlp, run by the Python that comes inside
 *  the app (lib/arm64-v8a: libpython.so is the program, libpython.zip.so its library, libqjs.so the JavaScript YouTube needs). Songs are
 *  kept as YouTube serves them, in files/web, apart from the copies from the PC, which the PC can replace or take away.
 *  links.json: the links, from the PC (playlists.txt) or added here. web.json: the songs they brought. */
final class Links {
  private static Links one;
  static Links get(Context c) { if (one == null) one = new Links(c.getApplicationContext()); return one; }
  static final String YTDLP = "https://github.com/yt-dlp/yt-dlp/releases/latest/download/";
  private final Context app; private final Handler main = new Handler(Looper.getMainLooper()); private final ExecutorService worker = Executors.newSingleThreadExecutor();
  final File dir, songs, covers; Runnable listener; volatile boolean running, stop; volatile String message = "", now = "", which = ""; volatile int done, total, added; private volatile Process proc;
  private Links(Context c) { app = c; dir = new File(c.getFilesDir(), "web"); songs = new File(dir, "songs"); covers = new File(dir, "covers"); songs.mkdirs(); covers.mkdirs(); }
  private Library lib() { return Player.get(app).lib; }
  private void tell() { main.post(() -> { if (listener != null) listener.run(); }); }
  static boolean can(Context c) { return new File(c.getApplicationInfo().nativeLibraryDir, "libpython.so").isFile(); }

  // ---------- the links ----------
  synchronized JSONArray list() { try { String t = lib().read("web/links.json"); return t == null ? new JSONArray() : new JSONArray(t); } catch (Exception e) { return new JSONArray(); } }
  private synchronized void save(JSONArray a) { lib().write("web/links.json", a.toString()); }
  /** The PC's playlists.txt, each time the app sees the PC's library: its links replace the ones it gave before; yours stay. */
  synchronized void fromPc(JSONArray pc) {
    if (pc == null) return; JSONArray a = list(), out = new JSONArray(); Map<String, JSONObject> was = new HashMap<>(); for (int i = 0; i < a.length(); i++) { JSONObject x = a.optJSONObject(i); if (x != null) was.put(x.optString("url"), x); }
    try {
      for (int i = 0; i < pc.length() && i < 200; i++) { JSONObject x = pc.optJSONObject(i); String u = x == null ? "" : x.optString("url"); if (!ok(u)) continue; JSONObject o = new JSONObject(); o.put("name", clean(x.optString("name"))); o.put("url", u); o.put("pc", true); JSONObject w = was.remove(u); if (w != null) { o.put("at", w.optLong("at")); o.put("n", w.optInt("n")); } out.put(o); have(u, x.optJSONArray("have")); }
      for (JSONObject w : was.values()) if (!w.optBoolean("pc")) out.put(w);
    } catch (Exception e) { CrashLog.note("links from the PC", e); return; }
    save(out); tell();
  }
  String add(String name, String url) {
    url = url == null ? "" : url.trim(); if (!ok(url)) return "That isn’t a link. Copy the playlist’s link from YouTube or YouTube Music and paste it here.";
    synchronized (this) { JSONArray a = list(); for (int i = 0; i < a.length(); i++) if (url.equals(a.optJSONObject(i).optString("url"))) return "That link is already here."; try { JSONObject o = new JSONObject(); o.put("name", clean(name.isEmpty() ? "From a link" : name)); o.put("url", url); a.put(o); } catch (Exception e) { return "?"; } save(a); }
    tell(); return "";
  }
  /** Takes the link away; with songs = true also the songs it brought. */
  void remove(String url, boolean songsToo) {
    String name = ""; synchronized (this) { JSONArray a = list(), out = new JSONArray(); for (int i = 0; i < a.length(); i++) { JSONObject x = a.optJSONObject(i); if (url.equals(x.optString("url"))) name = x.optString("name"); else out.put(x); } save(out); }
    if (songsToo && !running) { final String n = name; worker.execute(() -> { forget(url, n); lib().load(); main.post(() -> Player.get(app).libraryChanged()); tell(); }); } else tell();
  }
  private static boolean ok(String u) { return u.matches("https?://[^\\s]{4,2000}"); }
  private static String clean(String s) { s = s.replaceAll("[\\p{Cntrl}/\\\\]", " ").trim(); return s.isEmpty() ? "Playlist" : s.length() > 80 ? s.substring(0, 80) : s; }
  private static String hash(String s) { try { StringBuilder o = new StringBuilder(); for (byte x : MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8))) o.append(String.format("%02x", x)); return o.substring(0, 16); } catch (Exception e) { return "x"; } }
  private File archive(String url) { return new File(dir, "archive-" + hash(url) + ".txt"); }
  /** what the PC already downloaded from this link: the phone has those as copies, so yt-dlp passes them by */
  private void have(String url, JSONArray ids) {
    if (ids == null || ids.length() == 0) return; File f = archive(url); Set<String> lines = new HashSet<>(); try { if (f.isFile()) for (String l : new String(java.nio.file.Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8).split("\n")) if (!l.trim().isEmpty()) lines.add(l.trim()); } catch (Exception e) { /* start it again */ }
    int before = lines.size(); for (int i = 0; i < ids.length() && i < 20000; i++) { String l = ids.optString(i); if (l.matches("\\w+ [\\w-]{6,64}")) lines.add(l); } if (lines.size() == before) return;
    try (FileOutputStream o = new FileOutputStream(f)) { o.write((String.join("\n", lines) + "\n").getBytes(StandardCharsets.UTF_8)); } catch (Exception e) { CrashLog.note("archive", e); }
  }

  // ---------- the songs they brought (web.json): keys "web:<site> <id>" ----------
  synchronized JSONArray songsList() { try { String t = lib().read("web/web.json"); return t == null ? new JSONArray() : new JSONArray(t); } catch (Exception e) { return new JSONArray(); } }
  private synchronized void forget(String url, String name) {
    JSONArray a = songsList(), out = new JSONArray(); for (int i = 0; i < a.length(); i++) { JSONObject x = a.optJSONObject(i); if (url.equals(x.optString("from"))) { new File(songs, x.optString("file")).delete(); if (!x.optString("cf").isEmpty()) new File(covers, x.optString("cf")).delete(); } else out.put(x); }
    lib().write("web/web.json", out.toString()); archive(url).delete();
  }

  // ---------- updating ----------
  JSONObject state() {
    JSONObject o = new JSONObject(); try { o.put("can", can(app)); o.put("running", running); o.put("message", message); o.put("now", now); o.put("which", which); o.put("done", done); o.put("total", total); o.put("added", added); JSONArray l = list(), s = songsList(); Map<String, Integer> n = new HashMap<>(); for (int i = 0; i < s.length(); i++) n.merge(s.optJSONObject(i).optString("from"), 1, Integer::sum); for (int i = 0; i < l.length(); i++) l.optJSONObject(i).put("songs", n.getOrDefault(l.optJSONObject(i).optString("url"), 0)); o.put("links", l); } catch (Exception e) { /* only numbers and text */ } return o;
  }
  /** urls: the links to bring up to date, or null for all of them */
  void update(final Set<String> urls) {
    if (running || !can(app)) return; running = true; stop = false; message = ""; now = ""; which = ""; done = total = added = 0; CopyService.start(app); tell();
    worker.execute(() -> {
      PowerManager.WakeLock w = ((PowerManager) app.getSystemService(Context.POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "loudbox:links"); w.acquire(3 * 3600000L); int bad = 0; String why = "";
      try {
        ready(); JSONArray a = list(); for (int i = 0; i < a.length() && !stop; i++) { JSONObject x = a.getJSONObject(i); if (urls != null && !urls.contains(x.getString("url"))) continue; which = x.getString("name"); done = total = 0; now = "Looking at the playlist"; tell(); String r = one(x); if (!r.isEmpty()) { bad++; why = which + ": " + r; } else mark(x.getString("url")); lib().load(); main.post(() -> Player.get(app).libraryChanged()); }
        message = stop ? "Stopped. The songs that came stay." : bad > 0 ? why : added == 0 ? "Up to date. No new songs in your playlists." : "Done: " + added + (added == 1 ? " new song." : " new songs.");
      } catch (Exception e) { CrashLog.note("links", e); message = e instanceof Known ? e.getMessage() : "Something went wrong. Try again."; }
      finally { if (w.isHeld()) w.release(); running = false; proc = null; now = ""; which = ""; lib().load(); main.post(() -> { Player.get(app).libraryChanged(); tell(); CopyService.stop(app); }); }
    });
  }
  void halt() { stop = true; Process p = proc; if (p != null) p.destroy(); }
  private synchronized void mark(String url) { JSONArray a = list(); for (int i = 0; i < a.length(); i++) { JSONObject x = a.optJSONObject(i); if (url.equals(x.optString("url"))) try { x.put("at", System.currentTimeMillis()); } catch (Exception e) { /* text */ } } save(a); }
  static final class Known extends Exception { Known(String s) { super(s); } }

  /** One link: what's new in it comes down, one song at a time, each line yt-dlp prints is one thing that happened. "" or what went wrong. */
  private String one(JSONObject link) throws Exception {
    String url = link.getString("url"), name = link.getString("name"); if (new StatFs(app.getFilesDir().getPath()).getAvailableBytes() < 400_000_000L) throw new Known("The phone is almost full. Make room and try again.");
    List<String> a = new ArrayList<>(java.util.Arrays.asList("-f", "ba/b", "--no-warnings", "--newline", "--no-simulate", "--no-part", "--no-mtime", "--ignore-errors", "--no-overwrites", "--no-cache-dir",
      "--js-runtimes", "quickjs:" + new File(app.getApplicationInfo().nativeLibraryDir, "libqjs.so").getPath(), "--download-archive", archive(url).getPath(), "--write-thumbnail",
      "-o", new File(songs, "%(extractor_key)s-%(id)s.%(ext)s").getPath(), "-o", "thumbnail:" + new File(covers, "%(extractor_key)s-%(id)s.%(ext)s").getPath(),
      "--print", "before_dl:NOW\t%(playlist_index|0)s\t%(n_entries|0)s\t%(title)s",
      "--print", "after_move:GOT\t%(.{extractor_key,id,title,track,artist,creator,uploader,channel,album,duration,playlist_index,filepath})j"));
    if (isSingle(url)) a.add("--no-playlist"); a.add("--"); a.add(url);
    final String[] err = { "" }; final int[] got = { 0 };
    int code = run(a, line -> {
      if (line.startsWith("NOW\t")) { String[] p = line.split("\t", 4); try { done = Math.max(0, Integer.parseInt(p[1]) - 1); total = Integer.parseInt(p[2]); } catch (Exception e) { /* NA */ } now = p.length > 3 ? p[3] : ""; tell(); }
      else if (line.startsWith("GOT\t")) { try { keep(new JSONObject(line.substring(4)), url, name); got[0]++; added++; } catch (Exception e) { CrashLog.note("link song", e); } tell(); }
    }, line -> { if (line.startsWith("ERROR:")) err[0] = line; });
    if (stop) return ""; if (code != 0 && got[0] == 0 && !err[0].isEmpty() && !err[0].contains("has already been recorded")) return friendly(err[0]); return "";
  }
  private static boolean isSingle(String u) { return u.matches("(?i)https?://(www\\.|m\\.|music\\.)?youtube\\.com/watch\\?.*") || u.matches("(?i)https?://youtu\\.be/.*"); }
  private void keep(JSONObject j, String url, String name) throws Exception {
    File f = new File(j.optString("filepath")); if (!f.isFile() || !f.getParentFile().getCanonicalPath().equals(songs.getCanonicalPath())) return; String base = j.optString("extractor_key") + "-" + j.optString("id"), cf = "";
    File[] cs = covers.listFiles((d, n) -> n.startsWith(base + ".")); if (cs != null && cs.length > 0) cf = cs[0].getName();
    String who = first(j, "artist", "creator", "uploader", "channel").replaceAll(" - Topic$", ""), title = first(j, "track", "title");
    JSONObject s = new JSONObject(); s.put("k", "web:" + base); s.put("file", f.getName()); s.put("cf", cf); s.put("t", title.isEmpty() ? "Untitled" : title); s.put("a", who.isEmpty() ? "Unknown artist" : who.split(", ")[0]); s.put("al", j.optString("album", "")); s.put("p", name); s.put("d", j.optDouble("duration", 0)); s.put("n", j.optInt("playlist_index", 0)); s.put("at", System.currentTimeMillis() / 1000); s.put("from", url);
    synchronized (this) { JSONArray a = songsList(), out = new JSONArray(); for (int i = 0; i < a.length(); i++) if (!s.getString("k").equals(a.optJSONObject(i).optString("k"))) out.put(a.optJSONObject(i)); out.put(s); lib().write("web/web.json", out.toString()); }
  }
  private static String first(JSONObject j, String... k) { for (String x : k) { String v = j.optString(x, ""); if (!v.isEmpty() && !"null".equals(v) && !"NA".equals(v)) return v; } return ""; }
  static String friendly(String e) {
    e = e.replaceFirst("^ERROR:\\s*(\\[[^\\]]+\\]\\s*)?", "").replaceFirst("^[\\w-]{11}:\\s*", ""); String l = e.toLowerCase();
    if (l.contains("not a bot")) return "YouTube asked to confirm you’re not a bot. Wait a minute, then try again.";
    if (l.contains("confirm your age") || l.contains("age-restricted")) return "YouTube only plays this one for signed-in adults.";
    if (l.contains("private") || l.contains("unavailable") || l.contains("does not exist") || l.contains("removed")) return "That playlist isn’t there anymore, or it’s private.";
    if (l.contains("unsupported url")) return "That link isn’t a playlist or a song.";
    if (l.contains("getaddrinfo") || l.contains("unable to download") || l.contains("timed out") || l.contains("resolve") || l.contains("network") || l.contains("connection")) return "Couldn’t reach YouTube. Check that you’re online.";
    e = e.replaceAll("\\s*(Use --cookies|See https?:|Also see https?:).*$", "").trim(); return "YouTube said: " + (e.length() > 160 ? e.substring(0, 157) + "…" : e);
  }

  // ---------- Python and yt-dlp ----------
  private File python() { return new File(app.getNoBackupFilesDir(), "python"); }
  private File ytdlp() { return new File(app.getNoBackupFilesDir(), "yt-dlp"); }
  /** The first time (and after each new version of the app): Python's library out of its zip; yt-dlp from the app, or a newer one. */
  private void ready() throws Exception {
    File zip = new File(app.getApplicationInfo().nativeLibraryDir, "libpython.zip.so"), mark = new File(python(), ".from"); String from = zip.length() + "." + zip.lastModified();
    if (!mark.isFile() || !from.equals(read(mark))) {
      now = "Getting ready, once"; tell(); wipe(python()); python().mkdirs(); String root = python().getCanonicalPath() + File.separator;
      try (ZipInputStream z = new ZipInputStream(new FileInputStream(zip))) { ZipEntry e; byte[] b = new byte[65536]; while ((e = z.getNextEntry()) != null) { File f = new File(python(), e.getName()); if (!f.getCanonicalPath().startsWith(root)) continue; if (e.isDirectory()) { f.mkdirs(); continue; } f.getParentFile().mkdirs(); try (OutputStream o = new FileOutputStream(f)) { int n; while ((n = z.read(b)) > 0) o.write(b, 0, n); } } }
      write(mark, from);
    }
    File y = ytdlp(), ym = new File(y.getPath() + ".app"); String app0 = String.valueOf(CrashLog.version(app)); if (!y.isFile() || !ym.isFile() || !read(ym).startsWith(app0 + " ")) { try (InputStream in = app.getAssets().open("ytdlp")) { copy(in, y); } write(ym, app0 + " bundled"); }
    newer();
  }
  /** At most once a day: is there a newer yt-dlp? It comes from yt-dlp's own releases and must match the checksum they publish. */
  private void newer() {
    File t = new File(ytdlp().getPath() + ".looked"); if (t.isFile() && System.currentTimeMillis() - t.lastModified() < 86_400_000L) return; write(t, "");
    try {
      String sums = text(YTDLP + "SHA2-256SUMS"), want = ""; for (String l : sums.split("\n")) { String[] p = l.trim().split("\\s+"); if (p.length == 2 && p[1].equals("yt-dlp")) want = p[0]; } if (!want.matches("[0-9a-f]{64}")) return;
      if (want.equals(sha(ytdlp()))) return; now = "Getting the newest yt-dlp"; tell(); File part = new File(ytdlp().getPath() + ".new");
      HttpURLConnection c = open(YTDLP + "yt-dlp"); try (InputStream in = c.getInputStream()) { copy(in, part); } if (!want.equals(sha(part)) || part.length() < 1_000_000) { part.delete(); return; }
      if (!part.renameTo(ytdlp())) { part.delete(); return; } write(new File(ytdlp().getPath() + ".app"), CrashLog.version(app) + " " + want);
    } catch (Exception e) { CrashLog.note("yt-dlp update", e); }
  }
  interface Lines { void line(String s); }
  private int run(List<String> args, Lines out, Lines err) throws Exception {
    List<String> cmd = new ArrayList<>(); cmd.add(new File(app.getApplicationInfo().nativeLibraryDir, "libpython.so").getPath()); cmd.add(ytdlp().getPath()); cmd.addAll(args);
    ProcessBuilder b = new ProcessBuilder(cmd).directory(app.getCacheDir()); Map<String, String> env = b.environment(); String usr = new File(python(), "usr").getPath();
    env.put("LD_LIBRARY_PATH", usr + "/lib"); env.put("PYTHONHOME", usr); env.put("SSL_CERT_FILE", usr + "/etc/tls/cert.pem"); env.put("HOME", app.getNoBackupFilesDir().getPath()); env.put("TMPDIR", app.getCacheDir().getPath()); env.put("PYTHONUTF8", "1"); env.put("PYTHONIOENCODING", "utf-8"); env.put("PATH", app.getApplicationInfo().nativeLibraryDir + ":" + System.getenv("PATH"));
    Process p = b.start(); proc = p; p.getOutputStream().close(); Thread e = new Thread(() -> { try (BufferedReader r = new BufferedReader(new InputStreamReader(p.getErrorStream(), StandardCharsets.UTF_8))) { String l; while ((l = r.readLine()) != null) err.line(l); } catch (Exception x) { /* ended */ } }); e.start();
    try (BufferedReader r = new BufferedReader(new InputStreamReader(p.getInputStream(), StandardCharsets.UTF_8))) { String l; while ((l = r.readLine()) != null) out.line(l); }
    int code = p.waitFor(); e.join(2000); return code;
  }

  // ---------- small things ----------
  private static HttpURLConnection open(String u) throws Exception { HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection(); c.setConnectTimeout(10000); c.setReadTimeout(30000); c.setRequestProperty("User-Agent", "Loudbox"); if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode()); return c; }
  private static String text(String u) throws Exception { try (InputStream in = open(u).getInputStream()) { java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream(); byte[] b = new byte[16384]; int n; while ((n = in.read(b)) > 0) o.write(b, 0, n); return o.toString("UTF-8"); } }
  private static void copy(InputStream in, File to) throws Exception { File t = new File(to.getPath() + ".tmp"); try (OutputStream o = new FileOutputStream(t)) { byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) o.write(b, 0, n); } if (!t.renameTo(to)) throw new Exception("couldn’t be saved"); }
  private static String sha(File f) throws Exception { MessageDigest d = MessageDigest.getInstance("SHA-256"); try (InputStream in = new FileInputStream(f)) { byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) d.update(b, 0, n); } StringBuilder o = new StringBuilder(); for (byte x : d.digest()) o.append(String.format("%02x", x)); return o.toString(); }
  private static String read(File f) { try { return new String(java.nio.file.Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8); } catch (Exception e) { return ""; } }
  private static void write(File f, String s) { try (FileOutputStream o = new FileOutputStream(f)) { o.write(s.getBytes(StandardCharsets.UTF_8)); } catch (Exception e) { /* next time */ } }
  private static void wipe(File d) { File[] l = d.listFiles(); if (l != null) for (File x : l) { if (x.isDirectory()) wipe(x); x.delete(); } d.delete(); }
}
