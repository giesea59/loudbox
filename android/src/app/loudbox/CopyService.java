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

/** Keeps copying songs from the PC when you leave the app, with the progress in a notification. */
public final class CopyService extends android.app.Service {
  private static CopyService running; private final Handler h = new Handler(Looper.getMainLooper());
  static void start(Context c) { try { c.startForegroundService(new Intent(c, CopyService.class)); } catch (Exception e) { CrashLog.note("copy service", e); } }
  static void stop(Context c) { if (Sync.get(c).running || Links.get(c).running) return; if (running != null) { running.h.removeCallbacksAndMessages(null); running.stopForeground(STOP_FOREGROUND_REMOVE); running.stopSelf(); } }
  @Override public IBinder onBind(Intent i) { return null; }
  @Override public void onCreate() { running = this; }
  @Override public void onDestroy() { running = null; h.removeCallbacksAndMessages(null); }
  @Override public int onStartCommand(Intent i, int f, int id) {
    final Sync s = Sync.get(this); final Links l = Links.get(this); if (i != null && "stop".equals(i.getAction())) { s.stop = true; l.halt(); }
    try { if (Build.VERSION.SDK_INT >= 29) startForeground(2, card(), ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC); else startForeground(2, card()); } catch (Exception e) { CrashLog.note("copy foreground", e); }
    if (!s.running && !l.running) { stopForeground(STOP_FOREGROUND_REMOVE); stopSelf(); return START_NOT_STICKY; }
    h.removeCallbacksAndMessages(null); h.postDelayed(new Runnable() { @Override public void run() { ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(2, card()); h.postDelayed(this, 1500); } }, 1500); return START_NOT_STICKY;
  }
  @Override public void onTimeout(int id, int type) { Sync.get(this).stop = true; Links.get(this).halt(); stopSelf(); }   // Android allows six hours a day
  private Notification card() {
    ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(new NotificationChannel("copy", "Copying songs", NotificationManager.IMPORTANCE_LOW));
    Sync s = Sync.get(this); Links l = Links.get(this); Intent open = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
    return new Notification.Builder(this, "copy").setSmallIcon(R.drawable.bars).setContentTitle(!s.running && l.running ? (l.which.isEmpty() ? "Updating your playlists" : "Updating " + l.which) : s.total > 0 ? "Copying song " + Math.min(s.total, s.done + 1) + " of " + s.total : "Asking your PC…").setContentText(!s.running && l.running ? l.now : s.now)
      .setProgress(1000, !s.running && l.running ? (l.total > 0 ? l.done * 1000 / l.total : 0) : s.allBytes > 0 ? (int) (s.bytes * 1000 / s.allBytes) : 0, !s.running && l.running ? l.total == 0 : s.allBytes == 0).setOngoing(true).setOnlyAlertOnce(true).setContentIntent(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE))
      .addAction(new Notification.Action.Builder(Icon.createWithResource(this, android.R.drawable.ic_menu_close_clear_cancel), "Stop", PendingIntent.getForegroundService(this, 9, new Intent(this, CopyService.class).setAction("stop"), PendingIntent.FLAG_IMMUTABLE)).build()).build();
  }
}
