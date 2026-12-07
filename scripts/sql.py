#!/usr/bin/env python3
"""Exécute du SQL sur le projet Supabase via l'API de gestion.
Usage : python3 scripts/sql.py fichier.sql   |   python3 scripts/sql.py -c "select 1"
Le jeton est injecté par le proxy de l'environnement (ou SUPABASE_ACCESS_TOKEN)."""
import json, os, sys, urllib.request
REF = os.environ.get("SUPABASE_PROJECT_REF", "ahgwdwpniqdfagurwzwm")
TOKEN = os.environ.get("SUPABASE_ACCESS_TOKEN", "proxy-injected")
q = sys.argv[2] if sys.argv[1] == "-c" else open(sys.argv[1]).read()
if sys.argv[1] != "-c":
    q = "begin;\n" + q + "\ncommit;"
req = urllib.request.Request(f"https://api.supabase.com/v1/projects/{REF}/database/query",
    data=json.dumps({"query": q}).encode(), method="POST",
    headers={"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"})
try:
    print(json.dumps(json.load(urllib.request.urlopen(req)), ensure_ascii=False, indent=1)[:4000])
except urllib.error.HTTPError as e:
    print("ERREUR", e.code, e.read().decode()[:2000]); sys.exit(1)
