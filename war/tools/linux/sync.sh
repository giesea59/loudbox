#!/bin/bash
# sync.sh <name> : pushes warlord/<name>, copies its LOG.md and its kept scripts (scratch/keep) to war/ on warlord/cloud and pushes that too. Never forces anything.
. "$(dirname "$0")/env.sh"; n=$1; wt=$W/wt/$n/Music/Player; repo=/home/user/loudbox; b=$(git -C "$wt" branch --show-current)
case "$b" in warlord/chart|warlord/quick|warlord/next3|warlord/studio|warlord/garage|warlord/race) ;; *) echo "branch '$b' is not ours to push"; exit 1;; esac
try() { for w in 0 2 4 8 16; do sleep $w; "$@" 2>&1 | grep -vE 'agent-proxy|^remote:|^$' ; [ ${PIPESTATUS[0]} = 0 ] && return 0; done; return 1; }
try git -C "$wt" push origin "$b:$b" || { echo "PUSH FAILED: $b"; exit 1; }
exec 9>$W/sync.lock; flock 9
[ "$(git -C $repo branch --show-current)" = warlord/cloud ] || { echo "main checkout is not on warlord/cloud"; exit 1; }
git -C $repo fetch -q origin warlord/cloud 2>/dev/null && { git -C $repo merge -q --no-edit FETCH_HEAD >/dev/null 2>&1 || { git -C $repo merge --abort; echo "MERGE CONFLICT on warlord/cloud: tell the Warlord"; exit 1; }; }
# what the laptop wrote into this log goes into the builder's own first, so that the copy below never wipes it out
[ -f $W/wt/$n/LOG.md ] && [ -f $repo/war/logs/$n.md ] && grep "^FROM THE LAPTOP" $repo/war/logs/$n.md | while IFS= read -r l; do grep -qxF -- "$l" $W/wt/$n/LOG.md || { printf '\n%s\n' "$l" >> $W/wt/$n/LOG.md; echo "NEW in your LOG.md: $l"; }; done
[ -f $W/wt/$n/LOG.md ] && sed -e "s#$W#<war>#g" -e "s#$S#<scratchpad>#g" $W/wt/$n/LOG.md > $repo/war/logs/$n.md
if [ -d $W/wt/$n/scratch/keep ]; then mkdir -p $repo/war/tests/$n; find $W/wt/$n/scratch/keep -maxdepth 2 -type f \( -name '*.js' -o -name '*.cjs' -o -name '*.mjs' -o -name '*.txt' -o -name '*.md' \) -size -200k -exec cp {} $repo/war/tests/$n/ \; ; fi
git -C $repo add -f war/logs/$n.md $([ -d $repo/war/tests/$n ] && echo war/tests/$n) 
if ! git -C $repo diff --cached --quiet; then git -C $repo commit -q -m "Log: $n" -m "Claude-Session: https://claude.ai/code/session_01AXjNRFL8GkaVT9ZNvryaAo
Co-Authored-By: Claude <noreply@anthropic.com>"; fi
ok=; for w in 0 3 8 15; do sleep $w; git -C $repo fetch -q origin warlord/cloud 2>/dev/null && { git -C $repo merge -q --no-edit FETCH_HEAD >/dev/null 2>&1 || { git -C $repo merge --abort; echo "MERGE CONFLICT on warlord/cloud: tell the Warlord"; exit 1; }; }; git -C $repo push -q origin warlord/cloud:warlord/cloud 2>/dev/null && { ok=1; break; }; done   # the laptop writes there too
[ $ok ] || echo "PUSH FAILED: warlord/cloud"
echo "synced $n: $(git -C "$wt" log -1 --format='%h %s')"
