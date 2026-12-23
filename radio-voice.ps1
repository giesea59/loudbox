<# The announcing machine of Radio Loudwater: Windows' own voices speak into memory, and the sound goes
   back to the helper. Nothing is played, no file is written, no window opens, nothing goes online.
   In (one line of JSON):  { "list": true }  or  { "say": [ { "voice": "name", "rate": 0, "text": "..." } ] }
   Out (one line of JSON): { "voices": [ { name, lang, gender } ] }  or  { "hz": 22050, "pcm": [ base64 of 16-bit mono ] }
   In a text, [p] is a short pause and [pp] a long one. #>
$ErrorActionPreference = 'Stop'
$out = [Console]::OpenStandardOutput()
function Send($o) { $b = [Text.Encoding]::ASCII.GetBytes(($o | ConvertTo-Json -Compress -Depth 5)); $out.Write($b, 0, $b.Length); $out.Flush() }
try {
  $in = [Console]::OpenStandardInput(); $ms = New-Object IO.MemoryStream; $in.CopyTo($ms)
  $req = [Text.Encoding]::UTF8.GetString($ms.ToArray()) | ConvertFrom-Json
  Add-Type -AssemblyName System.Speech
  $s = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $have = @($s.GetInstalledVoices() | Where-Object { $_.Enabled } | ForEach-Object { $_.VoiceInfo })
  if ($req.list) { Send @{ voices = @($have | ForEach-Object { @{ name = $_.Name; lang = $_.Culture.Name; gender = "$($_.Gender)" } }) }; exit 0 }
  $hz = 22050
  $fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo($hz, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
  $pcm = @()
  foreach ($p in @($req.say)) {
    $v = $have | Where-Object { $_.Name -eq $p.voice } | Select-Object -First 1
    if (-not $v) { $v = $have | Where-Object { $_.Culture.Name -like 'en*' } | Select-Object -First 1 }
    if (-not $v) { throw 'no voice' }
    $rate = [Math]::Max(-6, [Math]::Min(6, [int]$p.rate))
    $t = [Security.SecurityElement]::Escape([string]$p.text)
    $t = $t.Replace('[pp]', '<break time="650ms"/>').Replace('[p]', '<break time="300ms"/>')
    $ssml = '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="' + $v.Culture.Name + '">' + $t + '</speak>'
    $m = New-Object IO.MemoryStream
    $s.SelectVoice($v.Name); $s.Rate = $rate; $s.SetOutputToAudioStream($m, $fmt); $s.SpeakSsml($ssml); $s.SetOutputToNull()
    $pcm += [Convert]::ToBase64String($m.ToArray())
  }
  Send @{ hz = $hz; pcm = @($pcm) }
} catch { Send @{ error = "$($_.Exception.Message)" }; exit 1 }
