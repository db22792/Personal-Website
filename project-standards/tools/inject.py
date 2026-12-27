#!/usr/bin/env python3
"""Inject Daksh Standards Kit into an HTML file (idempotent) + report facts.
Usage: inject.py <html> <app-slug> [--check-only]
Prints JSON: marker, csp_meta, fields, search_inputs, checkboxes, pin/login, error_strings."""
import json, re, sys, pathlib, shutil, datetime

html_path, app = pathlib.Path(sys.argv[1]), sys.argv[2]
check_only = "--check-only" in sys.argv
t = html_path.read_text(errors="ignore")
facts = {
    "file": str(html_path), "bytes": len(t.encode()),
    "already_injected": "daksh-standards-kit" in t,
    "csp_meta": bool(re.search(r'http-equiv=["\']Content-Security-Policy', t, re.I)),
    "fields": len(re.findall(r"<(input|textarea|select)\b", t, re.I)),
    "search_inputs": len(re.findall(r'type=["\']search["\']|placeholder=["\'][^"\']*[Ss]earch', t)),
    "checkboxes": len(re.findall(r'type=["\']checkbox["\']', t)),
    "has_login_or_pin": bool(re.search(r"\b(PIN|login|sign in|password)\b", t, re.I)),
    "generic_error_candidates": sorted(set(re.findall(
        r"['\"]([^'\"]*(?:wrong|incorrect|invalid)[^'\"]*(?:pin|password|login|credentials)[^'\"]*)['\"]", t, re.I)))[:6],
    "enumerating_error_risk": sorted(set(re.findall(
        r"['\"]([^'\"]*(?:user not found|no account|email not|not registered|does not exist)[^'\"]*)['\"]", t, re.I)))[:6],
    "innerhtml_uses": t.count("innerHTML"),
    "lang_switcher": bool(re.search(r"Hinglish|मराठी|हिन्दी|Hindi", t)),
}
if not check_only and not facts["already_injected"]:
    backup_dir = pathlib.Path.home() / "workspace/project-standards/backups" / app
    backup_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
    shutil.copy2(html_path, backup_dir / f"{html_path.name}.{stamp}.bak")
    kit = (pathlib.Path.home()/"workspace/project-standards/standards-kit.js").read_text()
    tag = f'<script data-app="{app}">\n/* daksh-standards-kit v1 */\n{kit}\n</script>\n'
    if "</body>" in t:
        t = t.replace("</body>", tag + "</body>", 1)
    else:
        t += tag
    html_path.write_text(t)
    facts["injected"] = True
    facts["backup"] = str(backup_dir)
else:
    facts["injected"] = False
print(json.dumps(facts, indent=1, ensure_ascii=False))
