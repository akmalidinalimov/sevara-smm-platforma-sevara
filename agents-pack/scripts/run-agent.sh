#!/usr/bin/env bash
# Bitta agentni qo'lda sinash (platformasiz).
# Foydalanish: scripts/run-agent.sh <agent-nomi> <envelope.json> [model]
# Misol:       scripts/run-agent.sh idea-refiner scripts/examples/idea-refiner.json
set -euo pipefail
cd "$(dirname "$0")/.."
AGENT="${1:?agent nomi kerak}"; ENV_FILE="${2:?envelope JSON fayli kerak}"
MODEL="${3:-$(python3 -c "import json;print(json.load(open('config/agents.json'))['agents']['$AGENT']['model'])")}"
RUN_ID="$(python3 -c "import json;print(json.load(open('$ENV_FILE')).get('run_id','manual'))")"
mkdir -p "output/$RUN_ID"
claude -p --agent "$AGENT" --model "$MODEL" \
  --output-format json --json-schema "$(cat "schemas/$AGENT.json")" \
  --permission-mode acceptEdits \
  "$(cat "$ENV_FILE")" > "output/$RUN_ID/$AGENT.raw.json"
python3 - "$RUN_ID" "$AGENT" <<'PY'
import json,sys
run,agent=sys.argv[1],sys.argv[2]
raw=json.load(open(f"output/{run}/{agent}.raw.json"))
if raw.get("is_error"):
    print("XATO:", raw.get("result")); sys.exit(1)
res=raw.get("structured_output") or raw.get("result")
if isinstance(res,str):
    try: res=json.loads(res)
    except Exception: pass
json.dump(res,open(f"output/{run}/{agent}.json","w"),ensure_ascii=False,indent=2)
print(f"OK -> output/{run}/{agent}.json  (xarajat: {raw.get('total_cost_usd','?')} USD ekvivalent, {raw.get('duration_ms','?')} ms)")
PY
