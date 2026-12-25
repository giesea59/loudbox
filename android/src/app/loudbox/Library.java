package app.loudbox;

import android.content.ContentUris;
import android.content.Context;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Size;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

/** The songs on this phone: copies from the PC (files/songs, described in files/library.json) and, if you allow it, the music that
 *  was already here (asked from Android's own media list). */
final class Library {
  static final class Song { String key, title, artist, album, list, color, ext; int seconds, number; double loud; long added; File file, coverAt; Uri uri; boolean cover; }
  private final Context app; final File songs, covers; private Map<String, Song> map = new LinkedHashMap<>(); JSONArray lists = new JSONArray(), likes = new JSONArray(); boolean usePhone;

  Library(Context c) { app = c; songs = new File(c.getFilesDir(), "songs"); covers = new File(c.getFilesDir(), "covers"); songs.mkdirs(); covers.mkdirs(); usePhone = prefs().getBoolean("phoneMusic", false); if (test(c) && !new File(c.getFilesDir(), "library.json").isFile()) seed("seed", c.getFilesDir()); load(); }
  static boolean test(Context c) { return c.getPackageName().endsWith(".test"); }   // "Loudbox Test", beside the real app (build.js test)
  private void seed(String from, File to) {   // the test version brings a few made-up songs along
    try { String[] in = app.getAssets().list(from); if (in == null) return; if (in.length == 0) { try (InputStream i = app.getAssets().open(from); FileOutputStream o = new FileOutputStream(to)) { byte[] b = new byte[65536]; int n; while ((n = i.read(b)) > 0) o.write(b, 0, n); } return; } to.mkdirs(); for (String f : in) seed(from + "/" + f, new File(to, f)); }
    catch (Exception e) { CrashLog.note("test songs", e); }
  }
  android.content.SharedPreferences prefs() { return app.getSharedPreferences("loudbox", Context.MODE_PRIVATE); }
  synchronized Song song(String k) { return k == null ? null : map.get(k); }
  synchronized int size() { return map.size(); }
  synchronized java.util.List<String> keys() { return new java.util.ArrayList<>(map.keySet()); }

  static String name(String key) {   // a file name for a song, whatever its key looks like
    try { byte[] d = MessageDigest.getInstance("SHA-256").digest(key.getBytes(StandardCharsets.UTF_8)); StringBuilder s = new StringBuilder(); for (int i = 0; i < 12; i++) s.append(String.format("%02x", d[i])); return s.toString(); } catch (Exception e) { throw new RuntimeException(e); }
  }
  File songFile(String key, String ext) { return new File(songs, name(key) + "." + (ext.matches("[a-z0-9]{1,5}") ? ext : "bin")); }
  File coverFile(String key) { Song s = key.startsWith("web:") ? song(key) : null; return s != null && s.coverAt != null ? s.coverAt : new File(covers, name(key) + ".img"); }

  void load() {
    Map<String, Song> m = new LinkedHashMap<>();
    try {
      String t = read("library.json");
      if (t != null) {
        JSONObject o = new JSONObject(t); lists = o.optJSONArray("lists") == null ? new JSONArray() : o.optJSONArray("lists"); likes = o.optJSONArray("likes") == null ? new JSONArray() : o.optJSONArray("likes"); JSONArray a = o.getJSONArray("tracks");
        for (int i = 0; i < a.length(); i++) { JSONObject x = a.getJSONObject(i); Song s = new Song(); s.key = x.getString("k"); s.ext = x.optString("x", "mp3"); s.file = songFile(s.key, s.ext); if (!s.file.isFile()) continue; s.title = x.optString("t"); s.artist = x.optString("a"); s.album = x.optString("al"); s.list = x.optString("p"); s.color = x.optString("col"); s.seconds = (int) x.optDouble("d", 0); s.number = x.isNull("n") ? 0 : x.optInt("n"); s.loud = x.optDouble("lu", 0); s.added = x.optLong("at"); s.cover = coverFile(s.key).isFile(); m.put(s.key, s); }
      }
    } catch (Exception e) { CrashLog.note("library", e); }
    addWeb(m); if (usePhone && allowed()) addPhone(m); synchronized (this) { map = m; }
  }
  /** the songs your playlist links brought (Links), kept apart from the copies from the PC */
  private void addWeb(Map<String, Song> m) {
    try { String t = read("web/web.json"); if (t == null) return; JSONArray a = new JSONArray(t); File d = new File(app.getFilesDir(), "web"); for (int i = 0; i < a.length(); i++) { JSONObject x = a.getJSONObject(i); Song s = new Song(); s.key = x.getString("k"); if (m.containsKey(s.key)) continue; s.file = new File(d, "songs/" + new File(x.getString("file")).getName()); if (!s.file.isFile()) continue; String cf = x.optString("cf"); s.coverAt = cf.isEmpty() ? null : new File(d, "covers/" + new File(cf).getName()); s.cover = s.coverAt != null && s.coverAt.isFile(); s.ext = x.getString("file").replaceAll("^.*\\.", ""); s.title = x.optString("t"); s.artist = x.optString("a"); s.album = x.optString("al"); s.list = x.optString("p"); s.color = ""; s.seconds = (int) x.optDouble("d", 0); s.number = x.optInt("n"); s.added = x.optLong("at"); m.put(s.key, s); } }
    catch (Exception e) { CrashLog.note("web songs", e); }
  }
  static String permission() { return Build.VERSION.SDK_INT >= 33 ? "android.permission.READ_MEDIA_AUDIO" : "android.permission.READ_EXTERNAL_STORAGE"; }
  boolean allowed() { return app.checkSelfPermission(permission()) == PackageManager.PERMISSION_GRANTED; }
  private void addPhone(Map<String, Song> m) {
    String[] cols = { MediaStore.Audio.Media._ID, MediaStore.Audio.Media.TITLE, MediaStore.Audio.Media.ARTIST, MediaStore.Audio.Media.ALBUM, MediaStore.Audio.Media.DURATION, MediaStore.Audio.Media.TRACK, MediaStore.Audio.Media.DATE_ADDED };
    try (Cursor c = app.getContentResolver().query(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, cols, MediaStore.Audio.Media.IS_MUSIC + " != 0 AND " + MediaStore.Audio.Media.DURATION + " > 30000", null, MediaStore.Audio.Media.TITLE)) {
      while (c != null && c.moveToNext()) { Song s = new Song(); long id = c.getLong(0); s.key = "phone:" + id; s.uri = ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, id); s.title = text(c.getString(1), "Untitled"); s.artist = text(c.getString(2), "Unknown artist"); s.album = text(c.getString(3), ""); s.list = "On this phone"; s.color = ""; s.ext = ""; s.seconds = (int) (c.getLong(4) / 1000); s.number = c.getInt(5); s.added = c.getLong(6); s.cover = true; m.put(s.key, s); }
    } catch (Exception e) { CrashLog.note("phone music", e); }
  }
  private static String text(String s, String or) { return s == null || s.trim().isEmpty() || s.equals("<unknown>") ? or : s; }

  static JSONObject tell(Song s) throws org.json.JSONException { JSONObject x = new JSONObject(); x.put("k", s.key); x.put("t", s.title); x.put("a", s.artist); x.put("al", s.album); x.put("p", s.list); x.put("n", s.number); x.put("d", s.seconds); x.put("c", s.cover ? 1 : 0); x.put("col", s.color); x.put("at", s.added); return x; }
  synchronized JSONObject describe() {   // for the window
    JSONObject o = new JSONObject(); JSONArray a = new JSONArray();
    try { for (Song s : map.values()) a.put(tell(s)); o.put("tracks", a); o.put("lists", lists); o.put("likes", likes); o.put("phone", usePhone && allowed()); } catch (Exception e) { CrashLog.note("describe", e); }
    return o;
  }

  Bitmap cover(String key, int size) {
    try {
      Song s = song(key); if (s != null && s.uri != null) return Build.VERSION.SDK_INT >= 29 ? app.getContentResolver().loadThumbnail(s.uri, new Size(size, size), null) : null;
      File f = coverFile(key); if (!f.isFile()) return null; BitmapFactory.Options o = new BitmapFactory.Options(); o.inJustDecodeBounds = true; BitmapFactory.decodeFile(f.getPath(), o); int n = 1; while (Math.min(o.outWidth, o.outHeight) / (n * 2) >= size) n *= 2; o = new BitmapFactory.Options(); o.inSampleSize = n; return BitmapFactory.decodeFile(f.getPath(), o);
    } catch (Exception e) { return null; }
  }
  /** A small cover for the lists, made once and kept where Android may clear it away. */
  File small(String key) {
    File d = new File(app.getCacheDir(), "small"), f = new File(d, name(key) + ".jpg"); if (f.isFile() && f.lastModified() >= coverFile(key).lastModified()) return f;
    Bitmap b = cover(key, 144); if (b == null) return null; d.mkdirs(); float k = 144f / Math.min(b.getWidth(), b.getHeight()); if (k < .9f) b = Bitmap.createScaledBitmap(b, Math.round(b.getWidth() * k), Math.round(b.getHeight() * k), true);
    File t = new File(d, name(key) + "." + Thread.currentThread().getId() + ".new"); try (FileOutputStream o = new FileOutputStream(t)) { b.compress(Bitmap.CompressFormat.JPEG, 85, o); } catch (Exception e) { t.delete(); return null; } return t.renameTo(f) ? f : null;
  }
  InputStream open(String key) throws Exception { Song s = song(key); if (s == null) return null; return s.uri != null ? app.getContentResolver().openInputStream(s.uri) : new FileInputStream(s.file); }

  // ---------- small files; written beside the old one first, so a dead battery can't leave half of one ----------
  String read(String name) {
    File f = new File(app.getFilesDir(), name); if (!f.isFile()) return null;
    try (InputStream in = new FileInputStream(f)) { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) o.write(b, 0, n); return o.toString("UTF-8"); } catch (Exception e) { return null; }
  }
  synchronized void write(String name, String text) {
    File f = new File(app.getFilesDir(), name), t = new File(app.getFilesDir(), name + ".new");
    try (FileOutputStream o = new FileOutputStream(t)) { o.write(text.getBytes(StandardCharsets.UTF_8)); o.getFD().sync(); } catch (Exception e) { CrashLog.note("write " + name, e); return; } if (!t.renameTo(f)) CrashLog.note("rename " + name, null);
  }
}
