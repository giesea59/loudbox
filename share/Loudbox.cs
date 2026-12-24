// Loudbox.exe: the player's own window. It starts the helper (server.js) if it isn't running and
// shows the player in WebView2, the browser engine built into Windows, so Loudbox is its own
// program in the taskbar instead of an Edge window. build-exe.ps1 compiles it with the C#
// compiler that comes with Windows (.NET Framework 4.8), so it's C# 5: no $"" strings or ?.
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Collections.Generic;
using System.Runtime.InteropServices.WindowsRuntime;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Windows.Media;
using Windows.Storage.Streams;

// Windows' media controls (headphone and keyboard media buttons, the volume flyout's player).
// Edge connects a page to them by itself; WebView2 doesn't, so the program does: the page sends
// what's playing, and button presses go back to the page's media session handlers.
[ComImport, Guid("ddb0472d-c911-4a1f-86d9-dc3d71a95f5a"), InterfaceType(ComInterfaceType.InterfaceIsIInspectable)]
interface ISystemMediaTransportControlsInterop {
  [return: MarshalAs(UnmanagedType.IInspectable)] object GetForWindow(IntPtr appWindow, [In] ref Guid riid);
}

class MediaControls {
  readonly SystemMediaTransportControls smtc;
  string lastArt = null;
  public event Action<string> Pressed;   // "play", "pause", "nexttrack", "previoustrack"

  public MediaControls(IntPtr window) {
    var interop = (ISystemMediaTransportControlsInterop)WindowsRuntimeMarshal.GetActivationFactory(typeof(SystemMediaTransportControls));
    Guid iid = new Guid("99FA3FF4-1742-42A6-902E-087D41F965EC");   // ISystemMediaTransportControls
    smtc = (SystemMediaTransportControls)interop.GetForWindow(window, ref iid);
    smtc.IsEnabled = true;
    smtc.IsPlayEnabled = smtc.IsPauseEnabled = smtc.IsNextEnabled = smtc.IsPreviousEnabled = true;
    smtc.PlaybackStatus = MediaPlaybackStatus.Closed;
    smtc.ButtonPressed += (s, e) => {
      string a = null;
      switch (e.Button) {
        case SystemMediaTransportControlsButton.Play: a = "play"; break;
        case SystemMediaTransportControlsButton.Pause: a = "pause"; break;
        case SystemMediaTransportControlsButton.Next: a = "nexttrack"; break;
        case SystemMediaTransportControlsButton.Previous: a = "previoustrack"; break;
      }
      if (a != null && Pressed != null) Pressed(a);
    };
  }

  public void Update(bool playing, string title, string artist, string album, string art) {
    var d = smtc.DisplayUpdater;
    d.Type = MediaPlaybackType.Music;
    d.MusicProperties.Title = title ?? "";
    d.MusicProperties.Artist = artist ?? "";
    d.MusicProperties.AlbumTitle = album ?? "";
    if (art != lastArt) {
      lastArt = art;
      // (Windows refuses a null thumbnail, so a song without a cover keeps the last one's)
      if (!string.IsNullOrEmpty(art)) try { d.Thumbnail = RandomAccessStreamReference.CreateFromUri(new Uri(art)); } catch (Exception) { }
    }
    d.Update();
    smtc.PlaybackStatus = string.IsNullOrEmpty(title) && !playing ? MediaPlaybackStatus.Closed
                        : playing ? MediaPlaybackStatus.Playing : MediaPlaybackStatus.Paused;
  }
}

[assembly: AssemblyTitle("Loudbox")]
[assembly: AssemblyProduct("Loudbox")]
[assembly: AssemblyDescription("Loudbox music and video player")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

static class Program {
  public const string AppId = "Loudbox.MusicPlayer";
  // MUSIC_PLAYER_PORT runs a test copy beside the real one (server.js reads it too)
  public static readonly int Port = ParsePort(Environment.GetEnvironmentVariable("MUSIC_PLAYER_PORT"));
  static int ParsePort(string s) { int p; return int.TryParse(s, out p) && p > 1024 && p < 65536 ? p : 43117; }
  public static readonly string Origin = "http://127.0.0.1:" + Port;
  // where the window's size and the browser engine's data are kept
  public static readonly string DataDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), Port == 43117 ? "Loudbox" : "Loudbox-" + Port);
  // the same for both windows: they share one browser, which is how the desktop scene hears from the player
  public static Task<CoreWebView2Environment> Browser() {
    return CoreWebView2Environment.CreateAsync(null, Path.Combine(DataDir, "WebView2"), new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required --enable-features=HardwareMediaKeyHandling"));
  }
  public static string PlayerDir;

  [DllImport("shell32.dll")] static extern int SetCurrentProcessExplicitAppUserModelID([MarshalAs(UnmanagedType.LPWStr)] string id);
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr value);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);

  // a video opened with "Open with → Loudbox" (Windows passes its path)
  public static string OpenPath;

  [STAThread]
  static void Main(string[] args) {
    // one ID for the window, its shortcuts and a pin, so they share one taskbar button
    SetCurrentProcessExplicitAppUserModelID(AppId);
    try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch (Exception) { /* older Windows */ }
    PlayerDir = Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location);
    foreach (var a in args) if (File.Exists(a)) { OpenPath = Path.GetFullPath(a); break; }

    // the scene behind the desktop's icons is a process of its own (see Wallpaper)
    int parent;
    if (args.Length == 2 && args[0] == "--wallpaper" && int.TryParse(args[1], out parent)) {
      Application.EnableVisualStyles();
      Environment.ExitCode = Wallpaper.Run(parent);
      return;
    }

    bool first;
    using (var mutex = new Mutex(true, "Local\\" + AppId + (Port == 43117 ? "" : "." + Port), out first)) {
      if (!first) {
        // the open window plays it: wait for its helper (it may still be starting), then pass the file on
        if (OpenPath != null) {
          for (int i = 0; i < 80 && !HelperUp(); i++) Thread.Sleep(250);
          SendOpen(OpenPath);
        }
        ShowOther(); return;
      }
      Application.EnableVisualStyles();
      Application.SetCompatibleTextRenderingDefault(false);
      Application.Run(new MainForm());
    }
  }

  // Loudbox is already open: bring that window forward instead of opening a second one
  static void ShowOther() {
    var me = Process.GetCurrentProcess();
    foreach (var p in Process.GetProcessesByName(me.ProcessName)) {
      if (p.Id == me.Id || p.MainWindowHandle == IntPtr.Zero) continue;
      if (IsIconic(p.MainWindowHandle)) ShowWindow(p.MainWindowHandle, 9);   // SW_RESTORE
      SetForegroundWindow(p.MainWindowHandle);
      return;
    }
  }

  public static bool HelperUp() {
    try {
      var req = (HttpWebRequest)WebRequest.Create(Origin + "/api/ping");
      req.Headers.Add("x-music-player", "1");
      req.Timeout = 1500; req.Proxy = null;
      using (var r = (HttpWebResponse)req.GetResponse()) return r.StatusCode == HttpStatusCode.OK;
    } catch (Exception) { return false; }
  }

  // tells the helper to serve this file and have the player window play it (see /api/open in server.js)
  public static string SendOpen(string path) {
    try {
      var req = (HttpWebRequest)WebRequest.Create(Origin + "/api/open");
      req.Method = "POST"; req.ContentType = "application/json";
      req.Headers.Add("x-music-player", "1");
      req.Timeout = 5000; req.Proxy = null;
      var body = System.Text.Encoding.UTF8.GetBytes(new JavaScriptSerializer().Serialize(new Dictionary<string, string> { { "path", path } }));
      using (var s = req.GetRequestStream()) s.Write(body, 0, body.Length);
      using (var r = (HttpWebResponse)req.GetResponse())
      using (var rd = new StreamReader(r.GetResponseStream())) {
        var m = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(rd.ReadToEnd());
        object ok, msg;
        if (m.TryGetValue("ok", out ok) && ok is bool && (bool)ok) return null;
        return m.TryGetValue("message", out msg) && msg != null ? msg.ToString() : "Loudbox couldn't open that file.";
      }
    } catch (Exception) { return "Loudbox couldn't open that file. Close Loudbox and open it again."; }
  }

  static string FindDeno() {
    string[] tries = {
      Path.Combine(PlayerDir, "tools\\deno.exe"),
      Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads\\ytdlp-tools\\deno.exe"),
    };
    foreach (var t in tries) if (File.Exists(t)) return t;
    return "deno.exe";   // on PATH
  }

  // Starts server.js without a console window. It closes itself about a minute after the last
  // player window closes, so there is nothing to stop here.
  public static void StartHelper() {
    string music = Directory.GetParent(PlayerDir).FullName;
    string videos = Environment.GetFolderPath(Environment.SpecialFolder.MyVideos);
    if (string.IsNullOrEmpty(videos)) videos = Path.Combine(Directory.GetParent(music).FullName, "Videos");
    string args = "run --allow-net=127.0.0.1:" + Port + " --allow-read \"--allow-write=" + music + "," + videos + "\"" +
                  " --allow-run --allow-env --no-prompt \"" + Path.Combine(PlayerDir, "server.js") + "\" \"--videos=" + videos + "\"";
    var psi = new ProcessStartInfo(FindDeno(), args) {
      UseShellExecute = false, CreateNoWindow = true, WorkingDirectory = PlayerDir,
    };
    Process.Start(psi);
  }
}

class MainForm : Form {
  readonly WebView2 web = new WebView2();
  readonly Label status = new Label();
  readonly string dataDir = Program.DataDir;
  Process wall;   // the scene on the desktop, while it's on
  bool fullScreen;
  FormWindowState stateBeforeFull;
  Rectangle boundsBeforeFull;

  public MainForm() {
    Text = "Loudbox";
    BackColor = Color.FromArgb(0x16, 0x13, 0x29);
    try { Icon = Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location); } catch (Exception) { }
    StartPosition = FormStartPosition.Manual;
    MinimumSize = new Size(420, 300);
    LoadBounds();

    status.Dock = DockStyle.Fill;
    status.TextAlign = ContentAlignment.MiddleCenter;
    status.ForeColor = Color.FromArgb(0xAB, 0xA5, 0xC8);
    status.Font = new Font("Segoe UI", 11f);
    status.Text = "Starting Loudbox…";
    Controls.Add(status);

    web.Dock = DockStyle.Fill;
    web.DefaultBackgroundColor = BackColor;
    web.Visible = false;
    Controls.Add(web);

    Load += async (s, e) => await Start();
    FormClosing += (s, e) => { SaveBounds(); StopWallpaper(); };
  }

  async Task Start() {
    try {
      if (!Program.HelperUp()) {
        Program.StartHelper();
        var wait = Stopwatch.StartNew();
        while (!await Task.Run(() => Program.HelperUp())) {
          if (wait.ElapsedMilliseconds > 20000) throw new Exception("The player's helper didn't start. Run the Loudbox installer again.");
          await Task.Delay(250);
        }
      }
      await web.EnsureCoreWebView2Async(await Program.Browser());
      var core = web.CoreWebView2;
      core.Settings.AreDevToolsEnabled = false;
      core.Settings.IsStatusBarEnabled = false;
      core.Settings.AreBrowserAcceleratorKeysEnabled = true;
      core.DocumentTitleChanged += (s, e) => { Text = string.IsNullOrWhiteSpace(core.DocumentTitle) ? "Loudbox" : core.DocumentTitle; };
      core.ContainsFullScreenElementChanged += (s, e) => SetFullScreen(core.ContainsFullScreenElement);
      // links to other sites open in the normal browser
      core.NewWindowRequested += (s, e) => { e.Handled = true; OpenOutside(e.Uri); };
      core.NavigationStarting += (s, e) => {
        if (!e.Uri.StartsWith(Program.Origin + "/", StringComparison.OrdinalIgnoreCase)) { e.Cancel = true; OpenOutside(e.Uri); }
      };
      try {
        var media = new MediaControls(Handle);
        media.Pressed += a => BeginInvoke((Action)(() => {
          if (web.CoreWebView2 != null) web.CoreWebView2.PostWebMessageAsJson("{\"type\":\"media-key\",\"action\":\"" + a + "\"}");
        }));
        var json = new JavaScriptSerializer();
        core.WebMessageReceived += (s, e) => {
          try {
            var m = json.Deserialize<Dictionary<string, object>>(e.TryGetWebMessageAsString());
            object type; if (!m.TryGetValue("type", out type) || (string)type != "media") return;
            Func<string, string> str = k => { object v; return m.TryGetValue(k, out v) && v != null ? v.ToString() : ""; };
            media.Update(str("playing") == "True", str("title"), str("artist"), str("album"), str("art"));
          } catch (Exception) { /* not a message for us */ }
        };
      } catch (Exception) { /* no media controls on this Windows; the player still works */ }
      // what this program can do for the page, and what the page asks of it
      await core.AddScriptToExecuteOnDocumentCreatedAsync("window.loudboxHost={wallpaper:true}");
      core.WebMessageReceived += (s, e) => {
        try {
          var m = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(e.TryGetWebMessageAsString());
          object type, on; if (!m.TryGetValue("type", out type) || (string)type != "wallpaper" || !m.TryGetValue("on", out on)) return;
          StopWallpaper(); if (on is bool && (bool)on) StartWallpaper();
        } catch (Exception) { /* not a message for us */ }
      };
      // the helper keeps it until the page connects, then sends it there
      if (Program.OpenPath != null) {
        var err = await Task.Run(() => Program.SendOpen(Program.OpenPath));
        if (err != null) MessageBox.Show(this, err, "Loudbox", MessageBoxButtons.OK, MessageBoxIcon.Information);
      }
      web.Source = new Uri(Program.Origin + "/Player/");
      web.Visible = true;
      status.Visible = false;
    } catch (WebView2RuntimeNotFoundException) {
      status.Text = "Loudbox needs the Microsoft Edge WebView2 Runtime, which comes with Windows 11.\nInstall it from Microsoft, then open Loudbox again.";
    } catch (Exception ex) {
      status.Text = "Loudbox couldn't start.\n" + ex.Message;
    }
  }

  void StartWallpaper() {
    try {
      var p = Process.Start(new ProcessStartInfo(Assembly.GetExecutingAssembly().Location, "--wallpaper " + Process.GetCurrentProcess().Id) { UseShellExecute = false });
      wall = p; p.EnableRaisingEvents = true;
      p.Exited += (s, e) => { try { BeginInvoke((Action)(() => {
        if (wall != p) return;   // it was switched off
        wall = null; TellWallpaperOff(p.ExitCode == 2 ? "Loudbox can’t reach behind the icons on this version of Windows." : "The scene on the desktop stopped.");
      })); } catch (Exception) { } };
    } catch (Exception) { TellWallpaperOff("The scene on the desktop couldn’t start."); }
  }
  void TellWallpaperOff(string message) {
    if (web.CoreWebView2 != null) web.CoreWebView2.PostWebMessageAsJson(new JavaScriptSerializer().Serialize(new Dictionary<string, object> { { "type", "wallpaper" }, { "on", false }, { "message", message } }));
  }
  void StopWallpaper() {
    var p = wall; wall = null; if (p == null) return;
    try { using (var stop = EventWaitHandle.OpenExisting(Wallpaper.StopName(Process.GetCurrentProcess().Id))) stop.Set(); } catch (Exception) { }
    try { if (!p.WaitForExit(2500)) p.Kill(); } catch (Exception) { }
  }

  static void OpenOutside(string uri) {
    if (uri != null && (uri.StartsWith("https://") || uri.StartsWith("http://")))
      try { Process.Start(new ProcessStartInfo(uri) { UseShellExecute = true }); } catch (Exception) { }
  }

  void SetFullScreen(bool on) {
    if (on == fullScreen) return;
    fullScreen = on;
    if (on) {
      stateBeforeFull = WindowState; boundsBeforeFull = Bounds;
      WindowState = FormWindowState.Normal;
      FormBorderStyle = FormBorderStyle.None;
      Bounds = Screen.FromControl(this).Bounds;
    } else {
      FormBorderStyle = FormBorderStyle.Sizable;
      Bounds = boundsBeforeFull;
      WindowState = stateBeforeFull;
    }
  }

  // the window opens where it was last closed
  string BoundsFile { get { return Path.Combine(dataDir, "window.txt"); } }
  void LoadBounds() {
    Size = new Size(1280, 820);
    var area = Screen.PrimaryScreen.WorkingArea;
    Location = new Point(area.Left + (area.Width - Width) / 2, area.Top + (area.Height - Height) / 2);
    try {
      var p = File.ReadAllText(BoundsFile).Split(',');
      var r = new Rectangle(int.Parse(p[0]), int.Parse(p[1]), int.Parse(p[2]), int.Parse(p[3]));
      foreach (var sc in Screen.AllScreens) if (sc.WorkingArea.IntersectsWith(r)) { Bounds = r; break; }
      if (p.Length > 4 && p[4] == "max") WindowState = FormWindowState.Maximized;
    } catch (Exception) { /* first run */ }
  }
  void SaveBounds() {
    try {
      var r = fullScreen ? boundsBeforeFull : (WindowState == FormWindowState.Normal ? Bounds : RestoreBounds);
      bool max = fullScreen ? stateBeforeFull == FormWindowState.Maximized : WindowState == FormWindowState.Maximized;
      Directory.CreateDirectory(dataDir);
      File.WriteAllText(BoundsFile, r.X + "," + r.Y + "," + r.Width + "," + r.Height + (max ? ",max" : ""));
    } catch (Exception) { }
  }
}

// The scene as the desktop background: the player's page once more, with "?wall" (no controls, no sound, saves nothing), in a window
// placed between the desktop's picture and its icons. It runs as its own process because such a window shares its input with
// Explorer: should it ever hang, only it does. It ends with the player, or when the player says so.
class Wallpaper : Form {
  readonly WebView2 web = new WebView2();
  readonly System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer();
  bool asleep, half, locked, ready; int lost; Rectangle placed; IntPtr under;

  public static string StopName(int parent) { return "Local\\Loudbox.Wallpaper." + parent; }
  public static int Run(int parent) {
    var form = new Wallpaper();
    using (var stop = new EventWaitHandle(false, EventResetMode.ManualReset, StopName(parent))) {
      var h = form.Handle;   // makes the window, unseen; its messages reach this thread from now on
      if (!form.Place()) { form.Dispose(); return 2; }
      var watch = new Thread(() => {
        try { using (var p = Process.GetProcessById(parent)) while (!stop.WaitOne(400) && !p.HasExited) { } } catch (Exception) { /* the player is gone */ }
        try { form.BeginInvoke((Action)form.Close); } catch (Exception) { }
      });
      watch.IsBackground = true; watch.Start();
      form.FormClosed += (s, e) => Application.ExitThread();
      form.Begin(); Application.Run();
    }
    return Environment.ExitCode;
  }

  Wallpaper() {
    FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false; StartPosition = FormStartPosition.Manual; BackColor = Color.Black; Text = "Loudbox scene";
    web.Dock = DockStyle.Fill; web.DefaultBackgroundColor = Color.Black; Controls.Add(web);
    timer.Interval = 700; timer.Tick += (s, e) => Check();
    Microsoft.Win32.SystemEvents.SessionSwitch += (s, e) => { if (e.Reason == Microsoft.Win32.SessionSwitchReason.SessionLock) locked = true; else if (e.Reason == Microsoft.Win32.SessionSwitchReason.SessionUnlock) locked = false; };
  }
  protected override bool ShowWithoutActivation { get { return true; } }
  protected override CreateParams CreateParams { get { var p = base.CreateParams; p.ExStyle |= 0x08000000 | 0x80; return p; } }   // never takes the focus, never in Alt+Tab

  async void Begin() {
    try {
      await web.EnsureCoreWebView2Async(await Program.Browser());
      var core = web.CoreWebView2; core.IsMuted = true; core.Settings.AreDevToolsEnabled = false; core.Settings.AreDefaultContextMenusEnabled = false;
      core.NavigationCompleted += (s, e) => { if (!e.IsSuccess) { Environment.ExitCode = 3; Close(); return; } ready = true; asleep = false; Show(); Place(); Check(); };
      core.ProcessFailed += (s, e) => { Environment.ExitCode = 3; Close(); };
      web.Source = new Uri(Program.Origin + "/Player/?wall"); timer.Start();
    } catch (Exception) { Environment.ExitCode = 3; Close(); }
  }

  // Puts the window behind the icons. Up to Windows 11 23H2 a hidden "WorkerW" window exists for that, behind the one with the icons.
  // Since 24H2 the icons are a transparent layer over the picture in one window ("Progman"), and ours goes in between as a layer too.
  bool Place() {
    var progman = FindWindowW("Progman", null); if (progman == IntPtr.Zero) return false;
    IntPtr none; SendMessageTimeoutW(progman, 0x052C, new IntPtr(0xD), new IntPtr(1), 0, 1000, out none);
    bool layers = (Long(progman, -20) & 0x00200000) != 0; IntPtr icons = FindWindowExW(progman, IntPtr.Zero, "SHELLDLL_DefView", null), into = IntPtr.Zero;
    if (layers) { if (icons == IntPtr.Zero) return false; into = progman; }
    else {
      EnumWindows((h, l) => { if (FindWindowExW(h, IntPtr.Zero, "SHELLDLL_DefView", null) != IntPtr.Zero) into = FindWindowExW(IntPtr.Zero, h, "WorkerW", null); return true; }, IntPtr.Zero);
      if (into == IntPtr.Zero) into = FindWindowExW(progman, IntPtr.Zero, "WorkerW", null);
      if (into == IntPtr.Zero) return false;
    }
    SetWindowLongPtrW(Handle, -16, new IntPtr((Long(Handle, -16) & ~0x80CF0000L) | 0x40000000L));   // a child now, without a frame
    if (layers) { SetWindowLongPtrW(Handle, -20, new IntPtr(Long(Handle, -20) | 0x80000)); SetLayeredWindowAttributes(Handle, 0, 255, 2); }
    if (GetParent(Handle) != into) SetParent(Handle, into);
    if (GetParent(Handle) != into) return false;
    var b = Screen.PrimaryScreen.Bounds; var at = new POINT { x = b.Left, y = b.Top }; MapWindowPoints(IntPtr.Zero, into, ref at, 1);
    SetWindowPos(Handle, layers ? icons : IntPtr.Zero, at.x, at.y, b.Width, b.Height, (uint)(0x10 | (ready ? 0x40 : 0)));
    if (layers) { var picture = FindWindowExW(progman, IntPtr.Zero, "WorkerW", null); if (picture != IntPtr.Zero) SetWindowPos(picture, new IntPtr(1), 0, 0, 0, 0, 0x13); }
    placed = b; under = into; return true;
  }

  void Check() {
    if (!ready) return;
    // another screen size, or Explorer started again and took its windows with it: find the place once more
    if (!IsWindow(under) || Screen.PrimaryScreen.Bounds != placed) { if (!Place() && ++lost > 20) { Environment.ExitCode = 2; Close(); } return; }
    lost = 0; double seen = locked ? 0 : Seen(); bool rest = seen <= 0, most = !rest && seen < .5; if (rest == asleep && most == half) return;
    asleep = rest; half = most; web.CoreWebView2.PostWebMessageAsJson("{\"type\":\"sleep\",\"on\":" + (rest ? "true" : "false") + ",\"half\":" + (most ? "true" : "false") + "}");
  }

  // how much of the desktop shows between the windows, 0 to 1. None of it: nobody sees the scene and it rests. Less than half: half the pictures do
  internal static double Seen() {
    var wa = Screen.PrimaryScreen.WorkingArea; var left = new Region(wa);
    EnumWindows((h, l) => {
      if (!IsWindowVisible(h) || IsIconic(h)) return true;
      int cloaked; if (DwmGetWindowAttribute(h, 14, out cloaked, 4) == 0 && cloaked != 0) return true;
      long ex = Long(h, -20); if ((ex & 0x20) != 0 || (ex & 0x80000) != 0) return true;   // see-through overlays
      var name = new System.Text.StringBuilder(64); GetClassNameW(h, name, 64); var n = name.ToString(); if (n == "Progman" || n == "WorkerW" || n == "Shell_TrayWnd") return true;
      RECT r; if (DwmGetWindowAttribute(h, 9, out r, 16) != 0 && !GetWindowRect(h, out r)) return true;
      left.Exclude(Rectangle.FromLTRB(r.l - 3, r.t - 3, r.r + 3, r.b + 3)); return true;
    }, IntPtr.Zero);
    double area = 0; using (left) using (var m = new System.Drawing.Drawing2D.Matrix()) foreach (var s in left.GetRegionScans(m)) area += s.Width * s.Height;
    return area / ((double)wa.Width * wa.Height);
  }

  protected override void OnFormClosed(FormClosedEventArgs e) {
    timer.Stop(); base.OnFormClosed(e);
    SystemParametersInfoW(0x14, 0, null, 0);   // Windows draws its own picture again
  }

  struct POINT { public int x, y; }
  [StructLayout(LayoutKind.Sequential)] struct RECT { public int l, t, r, b; }
  delegate bool EnumProc(IntPtr h, IntPtr l);
  static long Long(IntPtr h, int i) { return GetWindowLongPtrW(h, i).ToInt64(); }
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowW(string cls, string name);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowExW(IntPtr parent, IntPtr after, string cls, string name);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr SendMessageTimeoutW(IntPtr h, uint msg, IntPtr w, IntPtr l, uint flags, uint ms, out IntPtr result);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassNameW(IntPtr h, System.Text.StringBuilder b, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool SystemParametersInfoW(uint action, uint p, string v, uint f);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc p, IntPtr l);
  [DllImport("user32.dll")] static extern IntPtr GetWindowLongPtrW(IntPtr h, int i);
  [DllImport("user32.dll")] static extern IntPtr SetWindowLongPtrW(IntPtr h, int i, IntPtr v);
  [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr h, uint key, byte alpha, uint flags);
  [DllImport("user32.dll")] static extern IntPtr SetParent(IntPtr h, IntPtr parent);
  [DllImport("user32.dll")] static extern IntPtr GetParent(IntPtr h);
  [DllImport("user32.dll")] static extern int MapWindowPoints(IntPtr from, IntPtr to, ref POINT p, uint n);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int hh, uint flags);
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int size);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out RECT v, int size);
}
