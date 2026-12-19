package app.loudbox;

import android.app.Presentation;
import android.app.WallpaperColors;
import android.app.WallpaperInfo;
import android.app.WallpaperManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.ColorDrawable;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.service.wallpaper.WallpaperService;
import android.view.Surface;
import android.view.SurfaceHolder;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import org.json.JSONObject;

/** The phone's wallpaper: the set you picked, on the home screen and the lock screen. A wallpaper is only a surface to draw on, while the
 *  sets are drawn by a page (wall.html), so the page is shown on a screen of its own that exists nowhere else, and that screen is the
 *  wallpaper. It moves only while you can see it. */
public final class Wall extends WallpaperService {
  static final java.util.Set<Eng> live = new java.util.HashSet<>();   // main thread only
  static void kept() { for (Eng e : live) e.say("kept", "null"); }
  static boolean can(Context c) { return c.getPackageManager().hasSystemFeature(PackageManager.FEATURE_LIVE_WALLPAPER); }
  static boolean on(Context c) { try { WallpaperInfo i = WallpaperManager.getInstance(c).getWallpaperInfo(); return i != null && c.getPackageName().equals(i.getPackageName()); } catch (Exception e) { return false; } }
  /** Android's own preview, where you say whether you want it, and where. */
  static boolean choose(Context c) {
    try { c.startActivity(new Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER).putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT, new ComponentName(c, Wall.class))); return true; }
    catch (Exception e) { try { c.startActivity(new Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER)); return true; } catch (Exception x) { CrashLog.note("wallpaper", x); return false; } }
  }

  @Override public Engine onCreateEngine() { return new Eng(); }

  final class Eng extends Engine {
    private final Handler main = new Handler(Looper.getMainLooper()); private final Player.Listener heard = () -> say("state", state());
    private Player player; private VirtualDisplay screen; private Presentation window; private WebView web; private Surface surface; private int w, h, fails; private boolean seen, loaded, gone;

    @Override public void onCreate(SurfaceHolder s) { super.onCreate(s); CrashLog.install(Wall.this); setTouchEventsEnabled(false); s.setFormat(PixelFormat.RGBX_8888); player = Player.get(Wall.this); player.others.add(heard); live.add(this); }
    @Override public void onSurfaceChanged(SurfaceHolder s, int format, int width, int height) {
      super.onSurfaceChanged(s, format, width, height); surface = s.getSurface(); if (screen != null && width == w && height == h) { screen.setSurface(surface); return; } w = width; h = height; build();
    }
    @Override public void onSurfaceDestroyed(SurfaceHolder s) { super.onSurfaceDestroyed(s); surface = null; if (screen != null) screen.setSurface(null); }
    @Override public void onVisibilityChanged(boolean v) { seen = v; if (web == null) { if (v && surface != null && !gone) build(); return; } if (v) web.onResume(); say("seen", v ? "true" : "false"); if (v) say("state", state()); else web.onPause(); }
    @Override public void onDestroy() { gone = true; live.remove(this); player.others.remove(heard); clear(); super.onDestroy(); }

    private void clear() {
      loaded = false; WebView x = web; web = null; Presentation p = window; window = null; VirtualDisplay d = screen; screen = null;
      try { if (p != null) p.dismiss(); } catch (Exception e) { CrashLog.note("wallpaper window", e); } try { if (x != null) x.destroy(); } catch (Exception e) { CrashLog.note("wallpaper page", e); } if (d != null) d.release();
    }
    private void build() {
      clear(); if (surface == null || !surface.isValid() || w < 1 || h < 1) return; if (fails > 3) { still(); return; }
      try {
        screen = getSystemService(DisplayManager.class).createVirtualDisplay("Loudbox wallpaper", w, h, getResources().getDisplayMetrics().densityDpi, surface, 0);
        window = new Presentation(Wall.this, screen.getDisplay(), R.style.App); window.getWindow().addFlags(WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED | WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS); window.getWindow().setBackgroundDrawable(new ColorDrawable(0xFF1C1833));
        web = new WebView(window.getContext()); web.setBackgroundColor(0xFF1C1833); web.setVerticalScrollBarEnabled(false); web.setHorizontalScrollBarEnabled(false); WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(100);
        web.setWebViewClient(new Pages(Wall.this, player.lib) {
          @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { CrashLog.note("the wallpaper's page was ended by Android", null); if (v == web) { fails++; main.post(() -> { clear(); main.postDelayed(() -> { if (!gone && seen && web == null) build(); }, 4000); }); } return true; }
        });
        web.setWebChromeClient(new WebChromeClient() { @Override public boolean onConsoleMessage(ConsoleMessage m) { if (m.messageLevel() == ConsoleMessage.MessageLevel.ERROR) CrashLog.note("wallpaper " + String.valueOf(m.sourceId()).replace(Pages.HOME, "") + ":" + m.lineNumber() + " " + m.message(), null); return true; } });
        web.addJavascriptInterface(new Bridge(web), "Native"); window.setContentView(web); window.show(); web.loadUrl(Pages.HOME + "wall.html");
      } catch (Throwable e) { CrashLog.note("wallpaper", e); fails++; clear(); still(); }
    }
    /** where the moving one can't be: the set's picture, still */
    private void still() {
      SurfaceHolder s = getSurfaceHolder(); android.graphics.Canvas c = null;
      try { String k = new JSONObject(player.lib.prefs().getString("window", "{}")).optString("set", "northern"); android.graphics.Bitmap b; try (java.io.InputStream in = getAssets().open("www/thumbs/" + k.replaceAll("[^a-z_]", "") + ".webp")) { b = android.graphics.BitmapFactory.decodeStream(in); } c = s.lockCanvas(); if (c == null || b == null) return; float z = Math.max((float) c.getWidth() / b.getWidth(), (float) c.getHeight() / b.getHeight()); c.drawColor(0xFF1C1833); c.translate((c.getWidth() - b.getWidth() * z) / 2, (c.getHeight() - b.getHeight() * z) / 2); c.scale(z, z); c.drawBitmap(b, 0, 0, new android.graphics.Paint(android.graphics.Paint.FILTER_BITMAP_FLAG)); }
      catch (Throwable e) { CrashLog.note("wallpaper picture", e); } finally { if (c != null) try { s.unlockCanvasAndPost(c); } catch (Exception e) { /* gone */ } }
    }
    private String state() {
      JSONObject o = new JSONObject(); try { JSONObject s = player.state(); for (String k : new String[] { "playing", "at", "dur" }) o.put(k, s.get(k)); Library.Song x = player.lib.song(s.optString("k")); if (x != null) o.put("song", Library.tell(x)); } catch (Exception e) { /* only numbers and text */ } return o.toString();
    }
    void say(String type, String json) { final String t = "onWall('" + type + "'," + json.replace(" ", " ").replace(" ", " ") + ")"; if (web != null && loaded) web.evaluateJavascript(t, null); }

    /** What the wallpaper's page may ask for: what you chose, and to say which colors it has (Android tints its own buttons after them). */
    final class Bridge {
      private final WebView of; Bridge(WebView v) { of = v; }
      @JavascriptInterface public String kept() { return player.lib.prefs().getString("window", ""); }
      @JavascriptInterface public void send(final String json) {
        main.post(() -> {
          if (of != web) return; try { JSONObject m = new JSONObject(json);
            if ("hello".equals(m.optString("do"))) { loaded = true; say("state", state()); say("seen", seen ? "true" : "false"); if (!seen) web.onPause(); }
            else if ("colors".equals(m.optString("do"))) { player.lib.prefs().edit().putInt("wallA", Color.parseColor(m.getString("a"))).putInt("wallB", Color.parseColor(m.getString("b"))).putInt("wallC", Color.parseColor(m.getString("c"))).apply(); if (Build.VERSION.SDK_INT >= 27) notifyColorsChanged(); }
          } catch (Exception e) { CrashLog.note("wallpaper bridge", e); }
        });
      }
    }
    @Override public WallpaperColors onComputeColors() { SharedPreferences p = player.lib.prefs(); return new WallpaperColors(Color.valueOf(p.getInt("wallA", 0xFF7AFFC8)), Color.valueOf(p.getInt("wallB", 0xFF121D2C)), Color.valueOf(p.getInt("wallC", 0xFF060C14))); }
  }
}
