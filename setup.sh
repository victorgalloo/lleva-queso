#!/usr/bin/env bash
# Crea el proyecto de Supabase, aplica supabase/schema.sql y escribe config.js con la llave anon (pública).
# Lo corre Victor: lee el token de ~/.config/supabase-builderday/pat sin imprimirlo.
set -euo pipefail
cd "$(dirname "$0")"
D=~/.config/supabase-builderday
PAT=$(cat "$D/pat"); API=https://api.supabase.com/v1
H=(-H "Authorization: Bearer $PAT" -H "Content-Type: application/json")
ORG=yrnbirtjaakomisakhyf
if [ ! -f "$D/ref" ]; then
  [ -f "$D/db_pass" ] || (umask 077; openssl rand -base64 24 | tr -d '/+=' > "$D/db_pass")
  body=$(node -e 'console.log(JSON.stringify({name:"lleva-queso",organization_id:process.argv[1],region:"us-east-1",db_pass:process.argv[2]}))' "$ORG" "$(cat "$D/db_pass")")
  r=$(curl -sS "${H[@]}" -X POST "$API/projects" -d "$body")
  ref=$(node -e 'const j=JSON.parse(process.argv[1]);if(!j.id){console.error(j.message||JSON.stringify(j));process.exit(1)}console.log(j.id)' "$r")
  echo "$ref" > "$D/ref"
fi
ref=$(cat "$D/ref"); echo "ref: $ref"
until [ "$(curl -sS "${H[@]}" "$API/projects/$ref" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).status))')" = ACTIVE_HEALTHY ]; do echo "esperando…"; sleep 10; done
q=$(node -e 'console.log(JSON.stringify({query:require("fs").readFileSync("supabase/schema.sql","utf8")}))')
curl -sS "${H[@]}" -X POST "$API/projects/$ref/database/query" -d "$q"; echo
anon=$(curl -sS "${H[@]}" "$API/projects/$ref/api-keys" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const k=JSON.parse(s);const a=k.find(x=>x.type==="publishable")||k.find(x=>x.name==="anon");console.log(a.api_key)})')
printf '// Llaves públicas del cliente (URL del proyecto + anon/publishable). Las escribe setup.sh.\nwindow.LQ_CONFIG = { url: "https://%s.supabase.co", anonKey: "%s" };\n' "$ref" "$anon" > config.js
echo "Prueba jalar:"; curl -sS -X POST "https://$ref.supabase.co/rest/v1/rpc/jalar" -H "apikey: $anon" -H "Content-Type: application/json" -d '{"p_lado":"con","p_n":1}'; echo
git add config.js && git commit -m "Conecta Supabase (url + llave pública)" && git push
