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

    bool first;
    using (var mutex = new Mutex(true, "Local\\" + AppId, out first)) {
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
  readonly string dataDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Loudbox");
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
    FormClosing += (s, e) => SaveBounds();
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
      var options = new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required --enable-features=HardwareMediaKeyHandling");
      var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(dataDir, "WebView2"), options);
      await web.EnsureCoreWebView2Async(env);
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
