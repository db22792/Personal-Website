#!/usr/bin/env python3
"""Deploy a staging dir to an EXISTING Vercel project (production).
Usage: deploy.py <vercel-project-name> <staging-dir>
Uploads each file by SHA1 via the Vercel connector, creates production
deployment, polls until READY/ERROR, prints JSON. Never creates projects."""
import base64, hashlib, json, pathlib, subprocess, sys, time

project, staging = sys.argv[1], pathlib.Path(sys.argv[2])
VERCEL = "/opt/hatch/bin/vercel"

def call(name, args):
    r = subprocess.run([VERCEL, "call-tool", "--name", name,
                        "--arguments-json", json.dumps(args)],
                       capture_output=True, text=True, timeout=300)
    out = (r.stdout or "") + (r.stderr or "")
    try:
        d = json.loads(r.stdout)
        # connector wraps MCP result: {"content":[{"text":"{\"result\": {...}}"}]}
        if isinstance(d, dict) and d.get("content"):
            inner = json.loads(d["content"][0]["text"])
            return inner.get("result", inner)
        return d
    except Exception:
        return {"_raw": out[:2000], "_rc": r.returncode}

files = []
for p in sorted(staging.rglob("*")):
    if p.is_file():
        data = p.read_bytes()
        sha = hashlib.sha1(data).hexdigest()
        rel = str(p.relative_to(staging))
        res = call("upload_file", {
            "contentLength": len(data), "xVercelDigest": sha,
            "requestBody": base64.b64encode(data).decode()})
        ok = res.get("ok", True) and "_raw" not in res or "already" in json.dumps(res).lower()
        files.append({"file": rel, "sha": sha, "size": len(data)})
        print(f"uploaded {rel} {len(data)}B sha={sha[:10]} -> {json.dumps(res)[:160]}", flush=True)

dep = call("create_deployment", {"requestBody": {
    "name": project, "project": project, "target": "production", "files": files}})
print("create_deployment:", json.dumps(dep)[:1200], flush=True)
d0 = dep.get("deployment") or dep
dep_id = d0.get("id")
url = d0.get("url")
state = d0.get("readyState") or d0.get("status")
for _ in range(24):
    if state in ("READY", "ERROR", "CANCELED") or not dep_id:
        break
    time.sleep(5)
    got = call("get_deployment", {"idOrUrl": dep_id})
    state = got.get("readyState") or got.get("status") or state
    url = got.get("url") or url
    print("state:", state, flush=True)
print(json.dumps({"project": project, "deployment_id": dep_id,
                  "url": url, "state": state, "files": [f["file"] for f in files]}))
