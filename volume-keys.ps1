<#
  Watches the Windows volume for a quick double press of a volume button (headphones,
  keyboard or phone-style), so the player can skip songs with it. server.js runs this.
    stdin:  "1" = the player wants double presses (music is playing), "0" = it doesn't.
    stdout: "next" after a double press of volume up, "prev" after volume down.
  A double press puts the volume back to where it was before the first press. A single
  press, holding the button, or dragging the slider is left alone. Exits when stdin closes.
#>
param([int]$GapMs = 400, [int]$QuietMs = 300)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class VkEnumeratorCom {}

[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IVkEnumerator {
  int EnumAudioEndpoints();
  [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IVkDevice dev);
}
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IVkDevice {
  [PreserveSig] int Activate(ref Guid iid, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o);
  int OpenPropertyStore();
  [PreserveSig] int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
}
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IVkVolume {
  int RegisterControlChangeNotify(); int UnregisterControlChangeNotify(); int GetChannelCount();
  int SetMasterVolumeLevel();
  [PreserveSig] int SetMasterVolumeLevelScalar(float level, ref Guid context);
  int GetMasterVolumeLevel();
  [PreserveSig] int GetMasterVolumeLevelScalar(out float level);
}

public static class VolumeKeys {
  static volatile bool armed = false;
  static volatile bool quit = false;
  struct Press { public long t; public int dir; public float before; }

  public static void Run(int gapMs, int quietMs) {
    var reader = new Thread(() => {
      string line;
      while ((line = Console.In.ReadLine()) != null) {
        // a writer may put a byte-order mark or \r around it, so look for the digit
        if (line.IndexOf('1') >= 0) armed = true; else if (line.IndexOf('0') >= 0) armed = false;
      }
      quit = true;
    });
    reader.IsBackground = true; reader.Start();

    var enumerator = (IVkEnumerator)new VkEnumeratorCom();
    IVkVolume vol = null; string devId = null;
    float last = -1; long lastLook = -10000, restoreAt = -10000; float restoreTo = -1;
    var presses = new List<Press>();
    var clock = Stopwatch.StartNew();
    Guid ctx = Guid.NewGuid();

    while (!quit) {
      Thread.Sleep(20);
      long now = clock.ElapsedMilliseconds;
      // the default output can change (headphones connecting), so look it up again every second
      if (vol == null || now - lastLook > 1000) {
        lastLook = now;
        try {
          IVkDevice dev; string id = null;
          if (enumerator.GetDefaultAudioEndpoint(0, 1, out dev) == 0 && dev.GetId(out id) == 0 && id != devId) {
            Guid iid = typeof(IVkVolume).GUID; object o;
            if (dev.Activate(ref iid, 23, IntPtr.Zero, out o) == 0) { vol = (IVkVolume)o; devId = id; last = -1; presses.Clear(); }
          }
        } catch { vol = null; devId = null; }
        if (vol == null) continue;
      }
      float s;
      if (vol.GetMasterVolumeLevelScalar(out s) != 0) { vol = null; devId = null; continue; }
      if (last < 0) { last = s; continue; }

      if (Math.Abs(s - last) > 0.001f) {
        // our own "put it back" change isn't a press
        if (restoreTo >= 0 && now - restoreAt < 500 && Math.Abs(s - restoreTo) < 0.002f) { last = s; restoreTo = -1; continue; }
        presses.Add(new Press { t = now, dir = s > last ? 1 : -1, before = last });
        last = s;
      }

      if (presses.Count > 0 && now - presses[presses.Count - 1].t >= quietMs) {
        if (presses.Count == 2 && armed && presses[0].dir == presses[1].dir && presses[1].t - presses[0].t <= gapMs) {
          restoreTo = presses[0].before; restoreAt = now;
          vol.SetMasterVolumeLevelScalar(restoreTo, ref ctx);
          Console.Out.WriteLine(presses[0].dir > 0 ? "next" : "prev");
          Console.Out.Flush();
        }
        presses.Clear();
      }
    }
  }
}
'@
[VolumeKeys]::Run($GapMs, $QuietMs)
