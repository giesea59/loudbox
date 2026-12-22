package app.loudbox;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.text.format.DateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** Waking up with music. Android keeps the alarm itself (the same way it keeps the clock app's), so it rings with the app closed and
 *  the phone asleep. The music starts at almost nothing and rises over the minutes you chose; the window shows the scene lighting up
 *  at the same pace. If no music can be heard after twenty seconds, the phone's own alarm sound rings instead. */
public final class Wake extends BroadcastReceiver {
  interface Listener { void changed(); }
  static Listener listener; static boolean ringing; private static long since; private static int rise; private static Ringtone bell;
  private static final Handler main = new Handler(Looper.getMainLooper());
  private static final String RING = "app.loudbox.WAKE_RING", AGAIN = "app.loudbox.WAKE_AGAIN", UP = "app.loudbox.WAKE_UP", MORE = "app.loudbox.WAKE_MORE", STOP = "app.loudbox.WAKE_STOP";

  // ---------- the plan: { on, at: "07:00", days, mins, vol, label, keys, due, again } ----------
  private static JSONObject plan(Context c) { try { return new JSONObject(c.getSharedPreferences("loudbox", Context.MODE_PRIVATE).getString("wake", "{}")); } catch (Exception e) { return new JSONObject(); } }
  private static void keep(Context c, JSONObject p) { c.getSharedPreferences("loudbox", Context.MODE_PRIVATE).edit().putString("wake", p.toString()).commit(); }   // now, not later: the phone may go off any moment
  static long next(String at, String days, long from) {   // the first time after "from" that it should ring
    int h = 7, m = 0; try { String[] t = at.split(":"); h = Integer.parseInt(t[0]); m = Integer.parseInt(t[1]); } catch (Exception e) { /* seven, then */ }
    for (int i = 0; i < 9; i++) {
      Calendar x = Calendar.getInstance(); x.setTimeInMillis(from); x.add(Calendar.DAY_OF_YEAR, i); x.set(Calendar.HOUR_OF_DAY, h); x.set(Calendar.MINUTE, m); x.set(Calendar.SECOND, 0); x.set(Calendar.MILLISECOND, 0);
      int d = x.get(Calendar.DAY_OF_WEEK); boolean end = d == Calendar.SATURDAY || d == Calendar.SUNDAY; if (x.getTimeInMillis() > from && ("week".equals(days) ? !end : !"weekend".equals(days) || end)) return x.getTimeInMillis();
    }
    return 0;
  }
  static void set(Context c, JSONObject m) {
    try {
      JSONObject p = plan(c); for (String k : new String[] { "on", "at", "days", "mins", "vol", "label", "keys" }) if (m.has(k)) p.put(k, m.get(k));
      p.put("due", p.optBoolean("on") ? next(p.optString("at", "07:00"), p.optString("days", "once"), System.currentTimeMillis()) : 0); keep(c, p); arm(c); tell();
    } catch (Exception e) { CrashLog.note("wake set", e); }
  }
  static JSONObject state(Context c) {
    JSONObject p = plan(c), o = new JSONObject();
    try { o.put("on", p.optBoolean("on")); o.put("at", p.optString("at", "07:00")); o.put("days", p.optString("days", "once")); o.put("mins", p.optInt("mins", 10)); o.put("vol", p.optInt("vol", 60)); o.put("due", p.optLong("due")); o.put("again", p.optLong("again")); o.put("ringing", ringing); o.put("since", ringing ? System.currentTimeMillis() - since : 0); o.put("rise", rise); } catch (Exception e) { /* only numbers and text */ }
    return o;
  }
  private static void tell() { if (listener != null) listener.changed(); }

  // ---------- Android's alarm clock ----------
  private static PendingIntent call(Context c, int code, String action) { return PendingIntent.getBroadcast(c, code, new Intent(c, Wake.class).setAction(action), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
  private static PendingIntent window(Context c) { return PendingIntent.getActivity(c, 3, new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
  private static void alarm(Context c, long when, PendingIntent what) {
    AlarmManager a = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE); a.cancel(what); if (when <= 0) return;
    try { a.setAlarmClock(new AlarmManager.AlarmClockInfo(when, window(c)), what); } catch (SecurityException e) { CrashLog.note("alarm", e); a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, what); }
  }
  private static void arm(Context c) { JSONObject p = plan(c); alarm(c, p.optBoolean("on") ? p.optLong("due") : 0, call(c, 1, RING)); }
  private static void again(Context c, long when) { try { JSONObject p = plan(c); p.put("again", when); keep(c, p); } catch (Exception e) { return; } alarm(c, when, call(c, 2, AGAIN)); }
  /** the real thing in ten seconds, to see how it goes with the phone locked */
  static void test(Context c) { try { JSONObject p = plan(c); p.put("test", true); keep(c, p); } catch (Exception e) { return; } again(c, System.currentTimeMillis() + 10000); tell(); }

  @Override public void onReceive(Context c, Intent i) {
    c = c.getApplicationContext(); String a = i.getAction(); if (a == null) return; JSONObject p = plan(c); long now = System.currentTimeMillis();
    try {
      switch (a) {
        case RING: if (!p.optBoolean("on")) return; if ("once".equals(p.optString("days", "once"))) { p.put("on", false); p.put("due", 0); } else p.put("due", next(p.optString("at", "07:00"), p.optString("days"), now)); keep(c, p); again(c, 0); arm(c); ring(c, p, Math.max(1, p.optInt("mins", 10)) * 60000, false); break;
        case AGAIN: { if (p.optLong("again") == 0) return; boolean test = p.optBoolean("test"); p.put("again", 0); p.remove("test"); keep(c, p); ring(c, p, test ? 20000 : 60000, !test); break; }
        case UP: up(c); break;
        case MORE: more(c); break;
        case STOP: stop(c); break;
        case Intent.ACTION_BOOT_COMPLETED: case Intent.ACTION_MY_PACKAGE_REPLACED: case Intent.ACTION_TIME_CHANGED: case Intent.ACTION_TIMEZONE_CHANGED:   // Android forgets alarms, or the clock itself moved
          if (Intent.ACTION_BOOT_COMPLETED.equals(a)) { p.put("again", 0); keep(c, p); } if (!p.optBoolean("on")) return; if ("once".equals(p.optString("days", "once")) && Intent.ACTION_BOOT_COMPLETED.equals(a) && p.optLong("due") < now) { p.put("on", false); p.put("due", 0); } else p.put("due", next(p.optString("at", "07:00"), p.optString("days", "once"), now)); keep(c, p); arm(c); break;
        default: break;
      }
    } catch (Exception e) { CrashLog.note("wake " + a, e); }
  }

  // ---------- the morning ----------
  private static void ring(Context c, JSONObject p, int ms, boolean goOn) {
    ((PowerManager) c.getSystemService(Context.POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "loudbox:wake").acquire(60000);   // until the player holds its own
    ringing = true; since = System.currentTimeMillis(); rise = ms; Player pl = Player.get(c); AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
    try { int top = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC); am.setStreamVolume(AudioManager.STREAM_MUSIC, Math.max(1, Math.round(top * p.optInt("vol", 60) / 100f)), 0); } catch (Exception e) { CrashLog.note("wake volume", e); }
    List<String> keys = new ArrayList<>(); JSONArray k = p.optJSONArray("keys"); if (k != null && !goOn) for (int i = 0; i < k.length(); i++) keys.add(k.optString(i));
    pl.wake(keys, p.optString("label"), ms); card(c, true); main.removeCallbacks(check); check = () -> { if (ringing && !Player.get(c).heard() && am.getMode() == AudioManager.MODE_NORMAL) bell(c); }; main.postDelayed(check, 20000); tell();
  }
  private static Runnable check = () -> { };
  private static void bell(Context c) {
    try {
      CrashLog.note("wake: no music after 20 seconds, the phone's own alarm sound instead", null); ((PowerManager) c.getSystemService(Context.POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "loudbox:bell").acquire(5 * 60000);
      bell = RingtoneManager.getRingtone(c, RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)); if (bell == null) return; bell.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build()); bell.setLooping(true); bell.play(); main.postDelayed(Wake::hush, 5 * 60000);
    } catch (Exception e) { CrashLog.note("wake bell", e); }
  }
  private static void hush() { if (bell != null) try { bell.stop(); } catch (Exception e) { /* it had stopped */ } bell = null; }
  private static void over(Context c) { ringing = false; main.removeCallbacks(check); hush(); ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).cancel(7); }
  static void up(Context c) { if (!ringing) return; over(c); Player.get(c).settle(); tell(); }
  static void stop(Context c) { over(c); again(c, 0); Player.get(c).pause(); tell(); }
  static void more(Context c) { over(c); Player.get(c).pause(); again(c, System.currentTimeMillis() + 9 * 60000); card(c, false); tell(); }
  /** you pressed pause yourself, on the lock screen or the headphones: that ends it too */
  static void paused(Context c) { if (!ringing) return; over(c); tell(); }

  private static Notification.Action button(Context c, int code, String text, String action) { return new Notification.Action.Builder(null, text, call(c, code, action)).build(); }
  private static void card(Context c, boolean now) {
    NotificationManager n = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE); NotificationChannel ch = new NotificationChannel("wake", "Wake-up", NotificationManager.IMPORTANCE_HIGH); ch.setSound(null, null); ch.enableVibration(false); ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC); n.createNotificationChannel(ch);
    Library.Song s = Player.get(c).lib.song(Player.get(c).key()); Notification.Builder b = new Notification.Builder(c, "wake").setSmallIcon(R.drawable.bars).setCategory(Notification.CATEGORY_ALARM).setVisibility(Notification.VISIBILITY_PUBLIC).setContentIntent(window(c)).setOnlyAlertOnce(!now).setTimeoutAfter(now ? 2 * 3600000L : 10 * 60000L);
    if (now) b.setContentTitle("Good morning").setContentText(s == null ? "" : s.title + " · " + s.artist).setOngoing(true).setFullScreenIntent(window(c), true).addAction(button(c, 4, "I’m up", UP)).addAction(button(c, 5, "9 more minutes", MORE)).addAction(button(c, 6, "Stop", STOP));
    else b.setContentTitle("Again at " + DateFormat.getTimeFormat(c).format(plan(c).optLong("again"))).setContentText("The music starts again by itself.").addAction(button(c, 6, "Don’t", STOP));
    try { n.notify(7, b.build()); } catch (Exception e) { CrashLog.note("wake card", e); }
  }
}
