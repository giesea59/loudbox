package app.loudbox;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;

/** Keeps the music going when the window is closed, and shows the player on the lock screen. */
public final class Service extends android.app.Service {
  private static Service running;
  private static final Handler later = new Handler(Looper.getMainLooper());
  private static final Runnable rest = () -> { if (running != null && !Player.get(running).isPlaying()) { running.stopForeground(STOP_FOREGROUND_DETACH); running.stopSelf(); } };

  static void start(Context c) {   // Android may say no when the app has long been in the background; the song still plays
    later.removeCallbacks(rest); if (running != null) { running.front(); return; }
    try { c.startForegroundService(new Intent(c, Service.class)); } catch (Exception e) { CrashLog.note("service", e); }
  }
  static void refresh(Context c) {
    if (running == null) return; Player p = Player.get(c);
    if (p.key() == null) { running.stopForeground(STOP_FOREGROUND_REMOVE); running.stopSelf(); return; }
    ((NotificationManager) c.getSystemService(NOTIFICATION_SERVICE)).notify(1, running.card()); later.removeCallbacks(rest); if (!p.isPlaying()) later.postDelayed(rest, 10 * 60000);
  }
  @Override public void onCreate() { running = this; CrashLog.install(this); }
  @Override public void onDestroy() { running = null; later.removeCallbacks(rest); }
  @Override public IBinder onBind(Intent i) { return null; }
  @Override public void onTaskRemoved(Intent i) { if (!Player.get(this).isPlaying()) { stopForeground(STOP_FOREGROUND_REMOVE); stopSelf(); } }
  @Override public int onStartCommand(Intent i, int flags, int id) {
    front(); String a = i == null ? null : i.getAction(); Player p = Player.get(this);
    if (a != null) switch (a) { case "toggle": p.toggle(); break; case "next": p.skip(false); break; case "prev": p.prev(); break; default: break; }
    if (p.key() == null) { stopForeground(STOP_FOREGROUND_REMOVE); stopSelf(); }
    return START_NOT_STICKY;
  }
  private void front() {
    try { if (Build.VERSION.SDK_INT >= 29) startForeground(1, card(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK); else startForeground(1, card()); } catch (Exception e) { CrashLog.note("foreground", e); }
  }
  private Notification.Action button(int icon, String text, String action) {
    return new Notification.Action.Builder(Icon.createWithResource(this, icon), text, PendingIntent.getForegroundService(this, action.hashCode(), new Intent(this, Service.class).setAction(action), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build();
  }
  private Notification card() {
    NotificationChannel ch = new NotificationChannel("music", "Now playing", NotificationManager.IMPORTANCE_LOW); ch.setShowBadge(false); ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC); ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(ch);
    Player p = Player.get(this); Library.Song s = p.lib.song(p.key()); Intent open = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
    Notification.Builder b = new Notification.Builder(this, "music").setSmallIcon(R.drawable.bars).setContentTitle(s == null ? "Loudbox" : s.title).setContentText(s == null ? "" : s.artist)
      .setContentIntent(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE)).setVisibility(Notification.VISIBILITY_PUBLIC).setOnlyAlertOnce(true).setOngoing(p.isPlaying()).setShowWhen(false)
      .addAction(button(android.R.drawable.ic_media_previous, "Previous", "prev"))
      .addAction(button(p.isPlaying() ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play, p.isPlaying() ? "Pause" : "Play", "toggle"))
      .addAction(button(android.R.drawable.ic_media_next, "Next", "next"))
      .setStyle(new Notification.MediaStyle().setMediaSession(p.session.getSessionToken()).setShowActionsInCompactView(0, 1, 2));
    if (p.art() != null) b.setLargeIcon(p.art()); return b.build();
  }
}
