<#
  Gives Loudbox its own identity in the Windows taskbar. The player runs in an Edge app window,
  which Windows would otherwise treat as Edge: pinning it pinned Edge, which then opened a
  plain browser window without the player's helper.
    -Marker <text>      find the player window whose title contains this (the page shows it
                        for a moment) and mark it as Loudbox: its own taskbar button, and
                        "Pin to taskbar" pins the Loudbox shortcut. server.js runs this.
    -Shortcuts <a|b|c>  mark these shortcuts as Loudbox, so the window and a pinned
                        shortcut share one taskbar button. The installer runs this.
  -Shortcut <path>  the shortcut whose command and icon a pin should use.
#>
param(
  [string]$Marker,
  [string]$Shortcuts,          # several: separate them with |
  [string]$Shortcut = (Join-Path $PSScriptRoot 'Loudbox.lnk'),
  [string]$AppId = 'Loudbox.MusicPlayer',
  [string]$Name = 'Loudbox'
)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;

[StructLayout(LayoutKind.Sequential, Pack = 4)] public struct AiKey { public Guid fmtid; public uint pid; }
[StructLayout(LayoutKind.Explicit)] public struct AiVariant { [FieldOffset(0)] public ushort vt; [FieldOffset(8)] public IntPtr p; [FieldOffset(16)] public IntPtr p2; }

[ComImport, Guid("886d8eeb-8cf2-4446-8d02-cdba1dbdcf99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAiStore {
  [PreserveSig] int GetCount(out uint n);
  [PreserveSig] int GetAt(uint i, out AiKey k);
  [PreserveSig] int GetValue(ref AiKey k, out AiVariant v);
  [PreserveSig] int SetValue(ref AiKey k, ref AiVariant v);
  [PreserveSig] int Commit();
}
[ComImport, Guid("00021401-0000-0000-C000-000000000046")] class AiShellLink {}

public static class AppIdentity {
  delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("shell32.dll")] static extern int SHGetPropertyStoreForWindow(IntPtr h, ref Guid iid, [MarshalAs(UnmanagedType.Interface)] out IAiStore store);
  [DllImport("ole32.dll")] static extern int PropVariantClear(ref AiVariant v);

  static readonly Guid FMT = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3");
  const uint RELAUNCH_COMMAND = 2, RELAUNCH_ICON = 3, RELAUNCH_NAME = 4, ID = 5, PREVENT_PINNING = 9;

  static void Set(IAiStore s, uint pid, string value) {
    var k = new AiKey { fmtid = FMT, pid = pid };
    var v = new AiVariant { vt = 31, p = Marshal.StringToCoTaskMemUni(value) };   // VT_LPWSTR
    try { int hr = s.SetValue(ref k, ref v); if (hr < 0) throw new COMException("SetValue " + pid + " hr=0x" + hr.ToString("X8"), hr); }
    finally { PropVariantClear(ref v); }
  }

  public static IntPtr Find(string marker) {
    IntPtr found = IntPtr.Zero;
    EnumWindows((h, l) => {
      if (!IsWindowVisible(h)) return true;
      var sb = new StringBuilder(512); GetWindowText(h, sb, 512);
      if (sb.ToString().Contains(marker)) { found = h; return false; }
      return true;
    }, IntPtr.Zero);
    return found;
  }

  public static void MarkWindow(IntPtr h, string appId, string command, string icon, string name) {
    Guid iid = typeof(IAiStore).GUID; IAiStore s;
    int hr = SHGetPropertyStoreForWindow(h, ref iid, out s);
    if (hr != 0) throw new COMException("SHGetPropertyStoreForWindow", hr);
    try {
      // the relaunch properties first: Windows reads them when the ID is set
      Set(s, RELAUNCH_COMMAND, command);
      Set(s, RELAUNCH_ICON, icon);
      Set(s, RELAUNCH_NAME, name);
      Set(s, ID, appId);
    } finally { Marshal.ReleaseComObject(s); }
  }

  public static string ReadWindowId(IntPtr h) {
    Guid iid = typeof(IAiStore).GUID; IAiStore s;
    if (SHGetPropertyStoreForWindow(h, ref iid, out s) != 0) return null;
    try {
      var k = new AiKey { fmtid = FMT, pid = ID }; AiVariant v;
      if (s.GetValue(ref k, out v) != 0 || v.vt != 31) return null;
      string r = Marshal.PtrToStringUni(v.p); PropVariantClear(ref v); return r;
    } finally { Marshal.ReleaseComObject(s); }
  }

  public static void MarkShortcut(string path, string appId) {
    object link = new AiShellLink();
    try {
      ((IPersistFile)link).Load(path, 2);   // STGM_READWRITE
      var s = (IAiStore)link;
      Set(s, ID, appId);
      int hr = s.Commit(); if (hr < 0) throw new COMException("Commit", hr);
      ((IPersistFile)link).Save(path, true);
    } finally { Marshal.ReleaseComObject(link); }
  }
}
'@

if ($Shortcuts) {
  foreach ($s in ($Shortcuts -split '\|' | Where-Object { $_ })) { [AppIdentity]::MarkShortcut($s, $AppId); "marked $s" }
}
if ($Marker) {
  # Windows caps the relaunch command at a few hundred characters and the helper's command line
  # is longer, so a pin opens the shortcut through Explorer instead
  $command = '"' + (Join-Path $env:SystemRoot 'explorer.exe') + '" "' + $Shortcut + '"'
  $icon = (New-Object -ComObject WScript.Shell).CreateShortcut($Shortcut).IconLocation
  if (-not $icon -or $icon -eq ',0') { $icon = (Join-Path $PSScriptRoot 'loudbox.ico') + ',0' }
  # the page shows the marker in its title for a few seconds; Edge takes a moment to copy it to the window
  $deadline = (Get-Date).AddSeconds(8)
  do { $h = [AppIdentity]::Find($Marker); if ($h -eq [IntPtr]::Zero) { Start-Sleep -Milliseconds 150 } } while ($h -eq [IntPtr]::Zero -and (Get-Date) -lt $deadline)
  if ($h -eq [IntPtr]::Zero) { throw "Couldn't find the player window." }
  [AppIdentity]::MarkWindow($h, $AppId, $command, $icon, $Name)
  "marked window $h as " + [AppIdentity]::ReadWindowId($h)
}
