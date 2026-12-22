package app.loudbox;

import android.content.Context;
import android.graphics.Bitmap;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/** Hands the pages (assets/www), songs, covers and your own picture to the window and the wallpaper, under one made-up address. Nothing
 *  in here goes online. */
class Pages extends WebViewClient {
  static final String HOME = "https://appassets.androidplatform.net/";   // an address Google keeps free for exactly this
  private static final Map<String, String> TYPES = new HashMap<>();
  static { for (String[] x : new String[][] { { "html", "text/html" }, { "js", "text/javascript" }, { "css", "text/css" }, { "jpg", "image/jpeg" }, { "png", "image/png" }, { "webp", "image/webp" }, { "txt", "text/plain" }, { "json", "application/json" }, { "bin", "application/octet-stream" } }) TYPES.put(x[0], x[1]); }
  private final Context app; private final Library lib;
  Pages(Context c, Library l) { app = c.getApplicationContext(); lib = l; }
  static File mine(Context c) { return new File(c.getFilesDir(), "mine.jpg"); }

  private static WebResourceResponse answer(int code, String type, InputStream in, String cache) { Map<String, String> h = new HashMap<>(); h.put("Cache-Control", cache); WebResourceResponse r = new WebResourceResponse(type, type.startsWith("text/") || type.contains("json") ? "UTF-8" : null, in); r.setStatusCodeAndReasonPhrase(code, code == 200 ? "OK" : "Not found"); r.setResponseHeaders(h); return r; }
  private static WebResourceResponse none() { return answer(404, "text/plain", new ByteArrayInputStream(new byte[0]), "no-store"); }
  @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
    Uri u = q.getUrl(); if (!u.toString().startsWith(HOME)) return u.getScheme() != null && u.getScheme().startsWith("http") ? none() : null;
    String p = u.getPath(); if (p == null) return none();
    try {
      if (p.startsWith("/song/")) { InputStream in = lib.open(p.substring(6)); if (in != null) return answer(200, "application/octet-stream", in, "no-store"); }
      else if (p.equals("/mine.jpg")) { File f = mine(app); if (f.isFile()) return answer(200, "image/jpeg", new FileInputStream(f), "no-store"); }
      else if (p.startsWith("/cover/")) {
        String k = p.substring(7); Library.Song s = lib.song(k);
        if (s != null && q.getUrl().getQuery() != null) { File t = lib.small(k); return t == null ? none() : answer(200, "image/jpeg", new FileInputStream(t), "max-age=86400"); }
        if (s != null && s.uri != null) { Bitmap b = lib.cover(k, 256); if (b != null) { ByteArrayOutputStream o = new ByteArrayOutputStream(); b.compress(Bitmap.CompressFormat.JPEG, 88, o); return answer(200, "image/jpeg", new ByteArrayInputStream(o.toByteArray()), "max-age=86400"); } }
        else if (lib.coverFile(k).isFile()) return answer(200, "image/jpeg", new FileInputStream(lib.coverFile(k)), "max-age=86400");
      } else { String f = p.substring(1), e = f.substring(f.lastIndexOf('.') + 1); if (!f.contains("..") && TYPES.containsKey(e)) return answer(200, TYPES.get(e), app.getAssets().open("www/" + f), "no-cache"); }
    } catch (Exception e) { CrashLog.note("page file " + p, e); }
    return none();
  }
  @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) { return !q.getUrl().toString().startsWith(HOME); }
}
