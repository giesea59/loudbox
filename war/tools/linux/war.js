// war.js: worktrees and test copies, all outside the owner's player.
//   node war.js new <name> <port> [from]     a goblin's worktree on a new branch warlord/<name>, with its own songs, videos, data and port
//   node war.js test <name> <port> [ref]     a detached test copy of any commit or branch (default warlord/main), same extras
//   node war.js up <name> [--empty]          start its helper (http://127.0.0.1:<port>/Player/), stays until "down"
//   node war.js down <name>                  stop its helper (only that one)
//   node war.js ls                           what exists, what runs
//   node war.js rm <name>                    remove the worktree and its test data (the branch stays)
// Layout: wt/<name>/Music/Player = the git worktree, wt/<name>/Music/<folders> = made-up songs, wt/<name>/Videos = made-up videos.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..'), REPO = path.join(ROOT, 'repo'), WT = path.join(ROOT, 'wt'), BASE = path.join(ROOT, 'test/base');
const WIN = process.platform === 'win32', DENO = process.env.LOUDBOX_DENO || (WIN ? path.join(process.env.USERPROFILE, 'Downloads/ytdlp-tools/deno.exe') : 'deno');
const [, , cmd, name, ...rest] = process.argv, dir = name && path.join(WT, name), player = name && path.join(dir, 'Music/Player');
const git = (...a) => cp.execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8' }).trim();
const link = (from, to, skip) => { for (const e of fs.readdirSync(from, { withFileTypes: true })) { if (skip && skip(e.name)) continue; const a = path.join(from, e.name), b = path.join(to, e.name); if (e.isDirectory()) { fs.mkdirSync(b, { recursive: true }); link(a, b); } else fs.copyFileSync(a, b); } };
const info = n => { try { return JSON.parse(fs.readFileSync(path.join(WT, n, 'war.json'), 'utf8')); } catch { return null; } };
// after a crash of the computer the old number may belong to somebody else's program: it only counts when its command line is one of our copies
const alive = pid => { try { process.kill(pid, 0); } catch { return false; } if (!WIN) { try { return fs.readFileSync(`/proc/${+pid}/cmdline`, 'utf8').includes(WT); } catch { return false; } } const r = cp.spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `(Get-CimInstance Win32_Process -Filter "ProcessId=${+pid}").CommandLine`], { encoding: 'utf8', windowsHide: true, timeout: 15000 }); return /Loudbox-War[\\/]wt/i.test(r.stdout || ''); };
const kill = pid => { if (WIN) cp.spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' }); else try { process.kill(-pid, 'SIGKILL'); } catch { /* gone */ } };
if (cmd === 'new' || cmd === 'test') {
  const port = +rest[0], ref = rest[1] || 'warlord/main'; if (!name || !/^[a-z0-9-]+$/.test(name) || !(port > 43129 && port < 44000) || port >= 43438 && port <= 43459) throw Error('usage: node war.js new <name> <port 43130-43998> [from]');
  for (const n of fs.existsSync(WT) ? fs.readdirSync(WT) : []) if (info(n) && n !== name && Math.abs(info(n).port - port) < 2) throw Error(`port ${port} is taken by ${n} (every copy needs its port and the one after it)`);
  fs.mkdirSync(path.join(dir, 'Music'), { recursive: true }); fs.mkdirSync(path.join(dir, 'Videos'), { recursive: true });
  if (cmd === 'new') { let has = false; try { git('rev-parse', '--verify', '-q', `refs/heads/warlord/${name}`); has = true; } catch { /* a new branch */ } git('worktree', 'add', ...(has ? [player, `warlord/${name}`] : ['-b', `warlord/${name}`, player, ref])); } else git('worktree', 'add', '--detach', player, ref);
  link(path.join(BASE, 'Music'), path.join(dir, 'Music'), n => n === 'Player'); link(path.join(BASE, 'Videos'), path.join(dir, 'Videos'));
  for (const f of ['library.js', 'library-cache.json', 'playlists.txt']) if (fs.existsSync(path.join(BASE, 'data', f))) fs.copyFileSync(path.join(BASE, 'data', f), path.join(player, f)); if (fs.existsSync(path.join(BASE, 'data/covers'))) { fs.mkdirSync(path.join(player, 'covers'), { recursive: true }); link(path.join(BASE, 'data/covers'), path.join(player, 'covers')); }
  fs.writeFileSync(path.join(dir, 'war.json'), JSON.stringify({ name, port, kind: cmd, ref }));
  console.log(`${player}\nbranch ${cmd === 'new' ? 'warlord/' + name : '(detached) ' + ref}, http://127.0.0.1:${port}/Player/ after: node war.js up ${name}`);
} else if (cmd === 'up') {
  const w = info(name); if (!w) throw Error('no such copy: ' + name); if (w.pid && alive(w.pid)) { console.log(`already running: http://127.0.0.1:${w.port}/Player/ (pid ${w.pid})`); process.exit(); }
  const music = path.join(dir, 'Music'), videos = path.join(dir, 'Videos');
  // on an invisible desktop with a hidden console (desk.ps1): otherwise Windows opens a terminal window on the owner's screen for every powershell and ffmpeg it starts
  const args = ['run', `--allow-net=127.0.0.1:${w.port},127.0.0.1:${w.port + 1},127.0.0.1:9`, '--allow-read', `--allow-write=${music},${videos}`, '--allow-run', '--allow-env', '--no-prompt', path.join(player, 'server.js'), '--stay', `--videos=${videos}`];
  try { fs.unlinkSync(path.join(dir, 'pid.txt')); } catch { /* first time */ }
  // (the answer comes in a file: a pipe would stay open for as long as the helper lives)
  if (!WIN) { const log = fs.openSync(path.join(dir, 'helper.log'), 'w'), c = cp.spawn(DENO, args, { cwd: player, detached: true, stdio: ['ignore', log, log], env: { ...process.env, MUSIC_PLAYER_PORT: String(w.port), LOUDBOX_RELEASES: process.env.LOUDBOX_RELEASES || 'http://127.0.0.1:9/none' } }); c.unref(); fs.writeFileSync(path.join(dir, 'pid.txt'), String(c.pid)); }
  else cp.spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'desk.ps1'), '-Exe', DENO, '-CommandLine', args.map(x => /[\s]/.test(x) ? `"${x}"` : x).join(' '), '-Dir', player, '-PidFile', path.join(dir, 'pid.txt'), '-Log', path.join(dir, 'helper.log')], { stdio: 'ignore', windowsHide: true, timeout: 20000, env: { ...process.env, MUSIC_PLAYER_PORT: String(w.port), LOUDBOX_RELEASES: process.env.LOUDBOX_RELEASES || 'http://127.0.0.1:9/none' } });
  const p = { pid: +(fs.existsSync(path.join(dir, 'pid.txt')) ? fs.readFileSync(path.join(dir, 'pid.txt'), 'utf8') : 0) }; if (!p.pid) throw Error('did not start');
  w.pid = p.pid; fs.writeFileSync(path.join(dir, 'war.json'), JSON.stringify(w)); (async () => { for (let i = 0; i < 60; i++) { await new Promise(r => setTimeout(r, 200)); try { const r = await fetch(`http://127.0.0.1:${w.port}/api/ping`, { headers: { "x-music-player": "1" } }); if (r.ok) { console.log(`up: http://127.0.0.1:${w.port}/Player/ (pid ${p.pid}, log wt/${name}/helper.log)`); process.exit(); } } catch { /* not yet */ } } console.log('did not answer in 12 s, see wt/' + name + '/helper.log'); process.exit(1); })();
} else if (cmd === 'down') { const w = info(name); if (w && w.pid && alive(w.pid)) { kill(w.pid); console.log('stopped', name, w.pid); } else console.log(name, 'was not running'); if (w) { delete w.pid; fs.writeFileSync(path.join(dir, 'war.json'), JSON.stringify(w)); }
} else if (cmd === 'ls') { for (const n of fs.existsSync(WT) ? fs.readdirSync(WT) : []) { const w = info(n); if (w) console.log(n.padEnd(18), String(w.port), w.kind.padEnd(5), (w.pid && alive(w.pid) ? 'running ' + w.pid : 'stopped').padEnd(16), w.ref); }
} else if (cmd === 'rm') { const w = info(name); if (!w) throw Error('no such copy: ' + name); if (w.pid && alive(w.pid)) kill(w.pid); try { git('worktree', 'remove', '--force', player); } catch (e) { console.log(String(e.stderr || e.message).slice(0, 200)); } fs.rmSync(dir, { recursive: true, force: true }); git('worktree', 'prune'); console.log('removed', name);
} else console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(0, 9).join('\n'));
