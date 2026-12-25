<# The night radio's better voices speak through this: it calls the engine that came with them (onnxruntime.dll, in the
   voices folder) with sounds instead of words, a whole passage at a time. The package's own program can only read
   sentence by sentence. Nothing is played, nothing goes online, no window opens, no file is written.
   In (one line of JSON):  { "dll", "model", "voices", "say": [ { "ids": [0, 5, ...], "sid": 3, "speed": 1 } ] }
   Out (one line of JSON): { "parts": [ base64 of 16-bit mono, 24 kHz ] }  or  { "error": "..." } #>
$ErrorActionPreference = 'Stop'
$out = [Console]::OpenStandardOutput()
function Send($o) { $b = [Text.Encoding]::ASCII.GetBytes(($o | ConvertTo-Json -Compress -Depth 4)); $out.Write($b, 0, $b.Length); $out.Flush() }
try {
  $me = [Diagnostics.Process]::GetCurrentProcess(); $me.PriorityClass = 'BelowNormal'   # everything else on this computer goes first
  $in = [Console]::OpenStandardInput(); $ms = New-Object IO.MemoryStream; $in.CopyTo($ms)
  $j = [Text.Encoding]::UTF8.GetString($ms.ToArray()) | ConvertFrom-Json
  Add-Type -TypeDefinition @'
using System; using System.IO; using System.Runtime.InteropServices;
public static class Speaker {
  [DllImport("kernel32", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr LoadLibraryExW(string f, IntPtr h, uint flags);
  [DllImport("kernel32", CharSet = CharSet.Ansi)] static extern IntPtr GetProcAddress(IntPtr h, string n);
  // the engine's functions stand in one table, whose order never changes (new ones go to its end)
  delegate IntPtr FBase(); delegate IntPtr FGet(uint v); delegate IntPtr FEnv(int level, IntPtr id, out IntPtr env); delegate IntPtr FOut(out IntPtr p); delegate IntPtr FInt(IntPtr o, int v);
  delegate IntPtr FSession(IntPtr env, [MarshalAs(UnmanagedType.LPWStr)] string path, IntPtr opt, out IntPtr s); delegate IntPtr FCpu(int alloc, int mem, out IntPtr info);
  delegate IntPtr FRun(IntPtr s, IntPtr ro, IntPtr[] inn, IntPtr[] inv, UIntPtr n, IntPtr[] outn, UIntPtr m, IntPtr[] outv);
  delegate IntPtr FTensor(IntPtr info, IntPtr data, UIntPtr bytes, long[] shape, UIntPtr dims, int type, out IntPtr v);
  delegate IntPtr FPart(IntPtr a, out IntPtr b); delegate IntPtr FCount(IntPtr a, out UIntPtr n); delegate IntPtr FMsg(IntPtr st); delegate void FFree(IntPtr p);
  const int Msg = 2, Env = 3, Session = 7, Go = 9, Options = 10, Threads = 24, Inter = 25, Tensor = 49, Data = 51, Count = 64, Shape = 65, Cpu = 69, FreeStatus = 93, FreeValue = 96, FreeShape = 99;
  static IntPtr api, env, session, info; static string voices; static IntPtr[] names, sound;
  static T F<T>(int i) { return (T)(object)Marshal.GetDelegateForFunctionPointer(Marshal.ReadIntPtr(api, i * IntPtr.Size), typeof(T)); }
  static void Ok(IntPtr st) { if (st == IntPtr.Zero) return; string m = Marshal.PtrToStringAnsi(F<FMsg>(Msg)(st)); F<FFree>(FreeStatus)(st); throw new Exception(m); }
  public static void Open(string dll, string model, string voiceFile, int threads) {
    IntPtr h = LoadLibraryExW(dll, IntPtr.Zero, 8); if (h == IntPtr.Zero) throw new Exception("the engine doesn't load (" + Marshal.GetLastWin32Error() + ")");
    IntPtr b = ((FBase)Marshal.GetDelegateForFunctionPointer(GetProcAddress(h, "OrtGetApiBase"), typeof(FBase)))();
    api = ((FGet)Marshal.GetDelegateForFunctionPointer(Marshal.ReadIntPtr(b), typeof(FGet)))(12); if (api == IntPtr.Zero) throw new Exception("another kind of engine");
    IntPtr opt; Ok(F<FEnv>(Env)(3, Marshal.StringToHGlobalAnsi("radio"), out env)); Ok(F<FOut>(Options)(out opt)); Ok(F<FInt>(Threads)(opt, threads)); Ok(F<FInt>(Inter)(opt, 1));
    Ok(F<FSession>(Session)(env, model, opt, out session)); Ok(F<FCpu>(Cpu)(1, 0, out info)); voices = voiceFile;
    names = new IntPtr[] { Marshal.StringToHGlobalAnsi("tokens"), Marshal.StringToHGlobalAnsi("style"), Marshal.StringToHGlobalAnsi("speed") }; sound = new IntPtr[] { Marshal.StringToHGlobalAnsi("audio") };
  }
  public static string Say(long[] ids, int sid, float speed) {
    // a voice is 510 rows of 256 numbers, one row for every length of a passage
    byte[] row = new byte[1024]; using (FileStream f = File.OpenRead(voices)) { f.Seek(((long)sid * 510 + Math.Max(0, Math.Min(509, ids.Length - 3))) * 1024, SeekOrigin.Begin); if (f.Read(row, 0, 1024) != 1024) throw new Exception("no such voice"); }
    GCHandle a = GCHandle.Alloc(ids, GCHandleType.Pinned), b = GCHandle.Alloc(row, GCHandleType.Pinned), c = GCHandle.Alloc(new float[] { speed }, GCHandleType.Pinned); IntPtr[] v = new IntPtr[3], o = new IntPtr[1];
    try {
      Ok(F<FTensor>(Tensor)(info, a.AddrOfPinnedObject(), (UIntPtr)(ids.Length * 8), new long[] { 1, ids.Length }, (UIntPtr)2, 7, out v[0])); Ok(F<FTensor>(Tensor)(info, b.AddrOfPinnedObject(), (UIntPtr)1024, new long[] { 1, 256 }, (UIntPtr)2, 1, out v[1])); Ok(F<FTensor>(Tensor)(info, c.AddrOfPinnedObject(), (UIntPtr)4, new long[] { 1 }, (UIntPtr)1, 1, out v[2]));
      Ok(F<FRun>(Go)(session, IntPtr.Zero, names, v, (UIntPtr)3, sound, (UIntPtr)1, o)); IntPtr shape, data; UIntPtr n; Ok(F<FPart>(Shape)(o[0], out shape)); Ok(F<FCount>(Count)(shape, out n)); F<FFree>(FreeShape)(shape); Ok(F<FPart>(Data)(o[0], out data));
      float[] x = new float[(int)n]; Marshal.Copy(data, x, 0, x.Length); byte[] w = new byte[x.Length * 2]; for (int i = 0; i < x.Length; i++) { short s = (short)Math.Max(-32768, Math.Min(32767, (int)(x[i] * 32767))); w[i * 2] = (byte)s; w[i * 2 + 1] = (byte)(s >> 8); } return Convert.ToBase64String(w);
    } finally { foreach (IntPtr x in v) if (x != IntPtr.Zero) F<FFree>(FreeValue)(x); if (o[0] != IntPtr.Zero) F<FFree>(FreeValue)(o[0]); a.Free(); b.Free(); c.Free(); }
  }
}
'@
  [Speaker]::Open($j.dll, $j.model, $j.voices, [Math]::Max(1, [Math]::Min(4, [Environment]::ProcessorCount - 1)))
  $parts = @(foreach ($p in @($j.say)) { [Speaker]::Say([long[]]@($p.ids), [int]$p.sid, [single]$p.speed) })
  Send @{ parts = $parts }
} catch { Send @{ error = "$($_.Exception.Message)" } }
[Diagnostics.Process]::GetCurrentProcess().Kill()   # (nothing to tidy up: the memory goes back at once)
