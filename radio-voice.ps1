<# The voices of Radio Loudwater, as far as Windows has them: its own voices speak into memory, and the sound
   goes back to the helper. Nothing is played, no file is written, no window opens, nothing goes online.
   Windows keeps voices in two places. The old place gives the better sound (22 kHz); the newer one often
   has a voice or two more (16 kHz). Both are listed; a voice that is in both is taken from the old place.
   In (one line of JSON):  { "list": true }  or  { "say": [ { "voice": "name", "rate": 0, "text": "..." } ] }
   Out (one line of JSON): { "voices": [ { name, lang, gender } ] }  or  { "parts": [ { hz, pcm } or { wav } ] }
   (pcm: base64 of 16-bit mono; wav: base64 of a whole WAV file). In a text, [ms:300] is a pause of that length. #>
$ErrorActionPreference = 'Stop'
$out = [Console]::OpenStandardOutput()
function Send($o) { $b = [Text.Encoding]::ASCII.GetBytes(($o | ConvertTo-Json -Compress -Depth 5)); $out.Write($b, 0, $b.Length); $out.Flush() }
$script:rt = $null; $script:asTask = $null
function Newer {   # the newer place; an old Windows, or one without it, simply has none
  try {
    Add-Type -AssemblyName System.Runtime.WindowsRuntime
    [void][Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]
    [void][Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]
    $script:asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
    $script:rt = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
    return @([Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices)
  } catch { return @() }
}
function Await($op, $type) { $t = $script:asTask.MakeGenericMethod($type).Invoke($null, @($op)); if (-not $t.Wait(20000)) { throw 'the voice took too long' }; $t.Result }
try {
  $in = [Console]::OpenStandardInput(); $ms = New-Object IO.MemoryStream; $in.CopyTo($ms)
  $req = [Text.Encoding]::UTF8.GetString($ms.ToArray()) | ConvertFrom-Json
  Add-Type -AssemblyName System.Speech
  $s = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $have = @($s.GetInstalledVoices() | Where-Object { $_.Enabled } | ForEach-Object { $_.VoiceInfo })
  if ($req.list) {
    $old = @($have | ForEach-Object { @{ name = $_.Name; lang = $_.Culture.Name; gender = "$($_.Gender)" } })
    $new = @(Newer | Where-Object { $n = $_.DisplayName; -not ($have | Where-Object { $_.Name -eq $n -or $_.Name -eq "$n Desktop" }) } | ForEach-Object { @{ name = $_.DisplayName; lang = $_.Language; gender = "$($_.Gender)" } })
    Send @{ voices = @($old + $new) }; [Diagnostics.Process]::GetCurrentProcess().Kill()
  }
  $hz = 22050
  $fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo($hz, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
  $parts = @(); $newer = $null
  foreach ($p in @($req.say)) {
    $rate = [Math]::Max(-6, [Math]::Min(6, [int]$p.rate))
    $t = [Security.SecurityElement]::Escape([string]$p.text)
    $t = [regex]::Replace($t, '\[ms:(\d{1,4})\]', '<break time="$1ms"/>')
    $v = $have | Where-Object { $_.Name -eq $p.voice } | Select-Object -First 1
    if (-not $v) {
      if ($null -eq $newer) { $newer = @(Newer) }
      $w = $newer | Where-Object { $_.DisplayName -eq $p.voice } | Select-Object -First 1
      if ($w) {
        $speed = [Math]::Pow(3, $rate / 10).ToString('0.00', [Globalization.CultureInfo]::InvariantCulture)
        $ssml = '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="' + $w.Language + '"><prosody rate="' + $speed + '">' + $t + '</prosody></speak>'
        $script:rt.Voice = $w
        $st = Await ($script:rt.SynthesizeSsmlToStreamAsync($ssml)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
        $r = New-Object Windows.Storage.Streams.DataReader($st.GetInputStreamAt(0))
        [void](Await ($r.LoadAsync([uint32]$st.Size)) ([uint32]))
        $b = New-Object byte[] $st.Size; $r.ReadBytes($b)
        $parts += @{ wav = [Convert]::ToBase64String($b) }
        continue
      }
      $v = $have | Where-Object { $_.Culture.Name -like 'en*' } | Select-Object -First 1
    }
    if (-not $v) { throw 'no voice' }
    $ssml = '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="' + $v.Culture.Name + '">' + $t + '</speak>'
    $m = New-Object IO.MemoryStream
    $s.SelectVoice($v.Name); $s.Rate = $rate; $s.SetOutputToAudioStream($m, $fmt); $s.SpeakSsml($ssml); $s.SetOutputToNull()
    $parts += @{ hz = $hz; pcm = [Convert]::ToBase64String($m.ToArray()) }
  }
  Send @{ parts = @($parts) }
  [Diagnostics.Process]::GetCurrentProcess().Kill()   # everything is sent; the newer voices would keep a finished program alive for eight more seconds
} catch { Send @{ error = "$($_.Exception.Message)" }; exit 1 }
