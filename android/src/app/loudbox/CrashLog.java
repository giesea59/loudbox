package app.loudbox;

import android.content.Context;
import android.os.Build;
import android.util.Log;
import java.io.File;
import java.io.FileOutputStream;
import java.io.PrintWriter;
import java.io.StringWriter;

/** If the app crashes, what happened is kept on the phone and shown the next time it's opened. Nothing is sent anywhere. */
final class CrashLog {
  private static File file;
  static void install(Context c) {
    if (file != null) return; file = new File(c.getFilesDir(), "crash.txt"); final Context app = c.getApplicationContext(); final Thread.UncaughtExceptionHandler old = Thread.getDefaultUncaughtExceptionHandler();
    Thread.setDefaultUncaughtExceptionHandler((t, e) -> {
      try (FileOutputStream o = new FileOutputStream(file)) { o.write(("Loudbox " + version(app) + ", " + Build.MODEL + ", Android " + Build.VERSION.RELEASE + "\n" + text(e)).getBytes("UTF-8")); } catch (Exception x) { /* nothing more to do */ }
      if (old != null) old.uncaughtException(t, e);
    });
  }
  static String version(Context c) { try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName; } catch (Exception e) { return "?"; } }
  static String text(Throwable e) { StringWriter s = new StringWriter(); e.printStackTrace(new PrintWriter(s)); return s.toString(); }
  static String take(Context c) {
    File f = new File(c.getFilesDir(), "crash.txt"); if (!f.isFile()) return null;
    try { byte[] b = java.nio.file.Files.readAllBytes(f.toPath()); f.delete(); return new String(b, "UTF-8"); } catch (Exception e) { f.delete(); return null; }
  }
  static final StringBuilder notes = new StringBuilder();
  static synchronized void note(String what, Throwable e) { Log.w("Loudbox", what, e); if (notes.length() < 6000) notes.append(what).append(": ").append(e == null ? "" : e.toString()).append('\n'); }
}
