// Can phones reach this PC? Two things stand in the way most often, and both can be fixed from the Phone window:
//  - Windows Firewall only lets a program in on networks it calls private. A hotspot, a new network or a friend's
//    Wi-Fi are public. letThrough() adds one rule for exactly this: devices on the same network, to the phone page's
//    port, for this deno.exe. Windows asks for permission first.
//  - Guest, hotel and school Wi-Fi keeps devices apart. hotspot() switches on the one built into Windows, so the
//    phone and the PC have a network of their own.
// Nothing here runs unless the Phone window is open.
export function phoneNet({ port, log }) {
  const WIN = Deno.build.os === "windows", deno = Deno.execPath();
  async function ps(script, env = {}) {
    const r = await new Deno.Command("powershell.exe", { args: ["-NoProfile", "-NonInteractive", "-Command", "$ErrorActionPreference='Stop'; [Console]::OutputEncoding=[Text.Encoding]::UTF8; " + script], env, stdin: "null", stdout: "piped", stderr: "piped" }).output();
    const text = new TextDecoder().decode(r.stdout).trim(); if (!r.success && !text) throw new Error(new TextDecoder().decode(r.stderr).trim().split(/\r?\n/)[0] || "PowerShell failed"); return text;
  }
  const WINRT = `Add-Type -AssemblyName System.Runtime.WindowsRuntime; [void][Windows.Networking.Connectivity.NetworkInformation,Windows.Networking.Connectivity,ContentType=WindowsRuntime]; [void][Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager,Windows.Networking.NetworkOperators,ContentType=WindowsRuntime]; $pr=[Windows.Networking.Connectivity.NetworkInformation]::GetInternetConnectionProfile(); `;

  // every address of this PC with its network's name and kind (1 domain, 2 private, 4 public), and whether the firewall lets phones in there
  const CHECK = `$fw=New-Object -ComObject HNetCfg.FwPolicy2; $deno=$env:LB_DENO; $port=$env:LB_PORT; $cat=@{}; try { foreach ($p in Get-NetConnectionProfile) { $cat[[int]$p.InterfaceIndex]=@(@(4,2,1)[[int]$p.NetworkCategory], $p.Name) } } catch {}
$rules=@(foreach ($r in $fw.Rules) { if ($r.Enabled -and $r.Direction -eq 1 -and ($r.Protocol -eq 6 -or $r.Protocol -eq 256) -and $r.ApplicationName -and [Environment]::ExpandEnvironmentVariables($r.ApplicationName) -eq $deno) { if (-not $r.LocalPorts -or $r.LocalPorts -eq '*' -or ($r.LocalPorts -split ',') -contains $port) { ,@([int]$r.Action, [int]$r.Profiles) } } });
$nets=@(foreach ($i in [Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()) { if ($i.OperationalStatus -ne 'Up') { continue }; $ip4=$i.GetIPProperties(); $ix=-1; try { $ix=$ip4.GetIPv4Properties().Index } catch {}; foreach ($a in $ip4.UnicastAddresses) { if ($a.Address.AddressFamily -ne 'InterNetwork' -or $a.Address.ToString() -like '127.*') { continue }
  $k=4; $n=''; if ($cat.ContainsKey($ix)) { $k=$cat[$ix][0]; $n=$cat[$ix][1] }; $allow=$false; $block=$false; foreach ($r in $rules) { if ($r[1] -band $k) { if ($r[0] -eq 1) { $allow=$true } else { $block=$true } } }
  @{ ip=$a.Address.ToString(); name=$n; kind=$k; open=[bool]((-not $fw.FirewallEnabled($k)) -or ($allow -and -not $block -and -not $fw.BlockAllInboundTraffic($k))); sealed=[bool]($fw.FirewallEnabled($k) -and $fw.BlockAllInboundTraffic($k)) } } });
$hot=@{ can=$false; on=$false; ssid=''; pass='' }; try { ${WINRT} if ($pr) { $hot.can=([int][Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager]::GetTetheringCapabilityFromConnectionProfile($pr)) -eq 0; $m=[Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager]::CreateFromConnectionProfile($pr); $hot.on=([int]$m.TetheringOperationalState) -eq 1; $c=$m.GetCurrentAccessPointConfiguration(); $hot.ssid=$c.Ssid; $hot.pass=$c.Passphrase } } catch {}
ConvertTo-Json -Compress -Depth 4 @{ nets=$nets; hot=$hot }`;
  let last = null, at = 0, busy = null;
  function check(force) {   // at most every ten seconds, and never two at once
    if (!WIN || busy || (!force && Date.now() - at < 10_000)) return last; at = Date.now();
    busy = ps(CHECK, { LB_DENO: deno, LB_PORT: String(port) }).then((t) => { const j = JSON.parse(t); last = { nets: [].concat(j.nets || []), hot: j.hot }; }, (e) => log(`phone: couldn't look at the network: ${e.message}`)).finally(() => { busy = null; });
    return last;
  }

  async function letThrough() {
    if (!WIN) return "";
    // the part that needs permission: replaces an earlier rule of ours, lifts a block Windows set for this deno.exe (it does that when its question is closed), and lets phones in
    const rule = `$d='${deno.replaceAll("'", "''")}'; Get-NetFirewallRule -DisplayName 'Loudbox phones' -ErrorAction SilentlyContinue | Remove-NetFirewallRule; Get-NetFirewallApplicationFilter -Program $d -ErrorAction SilentlyContinue | Get-NetFirewallRule | Where-Object { $_.Direction -eq 'Inbound' -and $_.Action -eq 'Block' } | Disable-NetFirewallRule; New-NetFirewallRule -DisplayName 'Loudbox phones' -Description 'Lets phones on the same network open the Loudbox phone page while it is switched on. Made by Loudbox; safe to delete.' -Direction Inbound -Action Allow -Program $d -Protocol TCP -LocalPort ${port} -RemoteAddress LocalSubnet -Profile Any -ErrorAction Stop | Out-Null`;
    const b64 = btoa(String.fromCharCode(...new Uint8Array(Uint16Array.from(rule, (c) => c.charCodeAt(0)).buffer)));
    const t = await ps("try { $p=Start-Process powershell.exe -Verb RunAs -WindowStyle Hidden -Wait -PassThru -ArgumentList '-NoProfile','-NonInteractive','-EncodedCommand',$env:LB_RULE; if ($p.ExitCode -eq 0) { 'ok' } else { 'failed' } } catch { 'no' }", { LB_RULE: b64 }).catch(() => "failed");
    log(`phone: firewall rule: ${t}`); check(true); await busy;
    return t === "ok" ? "" : t === "no" ? "Windows needs your permission for this. Nothing was changed." : "Windows didn’t accept the rule. Is another firewall or a work policy in charge on this PC?";
  }

  async function hotspot(on) {
    if (!WIN) return "Switch on the hotspot in your computer’s own settings.";
    const t = await ps(`${WINRT} if (-not $pr) { 'offline'; return }; $m=[Windows.Networking.NetworkOperators.NetworkOperatorTetheringManager]::CreateFromConnectionProfile($pr); $as=([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0].MakeGenericMethod([Windows.Networking.NetworkOperators.NetworkOperatorTetheringOperationResult]); $op=${on ? "$m.StartTetheringAsync()" : "$m.StopTetheringAsync()"}; $task=$as.Invoke($null,@($op)); if (-not $task.Wait(25000)) { 'slow'; return }; [string][int]$task.Result.Status`).catch((e) => e.message);
    log(`phone: hotspot ${on ? "on" : "off"}: ${t}`); check(true); await busy;
    return t === "0" ? "" : t === "offline" ? "Windows only starts its hotspot while the PC is online." : t === "slow" ? "Windows is taking long to start it. Look under Settings › Network & internet › Mobile hotspot." : "Windows couldn’t start its hotspot. Look under Settings › Network & internet › Mobile hotspot.";
  }
  // what a phone's camera needs to join the hotspot
  const wifiText = (h) => { const q = (s) => String(s).replace(/([\;,:"])/g, "\\$1"); return `WIFI:T:WPA;S:${q(h.ssid)};P:${q(h.pass)};;`; };
  return { check, letThrough, hotspot, wifiText, fresh: () => last };
}
