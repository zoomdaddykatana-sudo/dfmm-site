#!/usr/bin/env bash
# Base imitée de Supabase, en local, pour tester une migration avant de l'exécuter dans le vrai projet.
# Usage :
#   bash outils/base-locale.sh                      -> base remise à neuf, toutes les migrations passées
#   bash outils/base-locale.sh supabase/tests/X.sql -> idem, puis le test (il finit par « FIN DU TEST », voulu)
#   bash outils/base-locale.sh --sql "select 1"     -> requête sur la base déjà prête (sans la refaire)
# Rien ne sort de la machine : PostgreSQL 16 local, port 54329, dossier /var/lib/postgresql/dfmm.
set -euo pipefail
cd "$(dirname "$0")/.."
PORT=54329
DONNEES=/var/lib/postgresql/dfmm
BIN=/usr/lib/postgresql/16/bin
# Fonctionne en root (session Claude Code), en postgres, ou avec sudo (GitHub Actions, Codex).
en_pg() {
  if [ "$(id -un)" = postgres ]; then "$@"
  elif [ "$(id -u)" = 0 ]; then su postgres -s /bin/bash -c "$(printf '%q ' "$@")"
  else sudo -u postgres "$@"; fi
}
en_root() { if [ "$(id -u)" = 0 ]; then "$@"; else sudo "$@"; fi; }
psql_local() { en_pg psql -X -q -h /tmp -p "$PORT" -d dfmm -v ON_ERROR_STOP=1 "$@"; }

if [ ! -s "$DONNEES/PG_VERSION" ]; then
  en_root mkdir -p "$DONNEES" && en_root chown postgres:postgres "$DONNEES"
  en_pg "$BIN/initdb" -D "$DONNEES" -A trust -U postgres >/dev/null
fi
if ! en_pg "$BIN/pg_ctl" -D "$DONNEES" status >/dev/null 2>&1; then
  en_pg "$BIN/pg_ctl" -D "$DONNEES" -o "-p $PORT -k /tmp" -l /tmp/dfmm-pg.log -w start >/dev/null
fi

if [ "${1:-}" = "--sql" ]; then psql_local -c "$2"; exit; fi

en_pg psql -X -q -h /tmp -p "$PORT" -d postgres -c "drop database if exists dfmm" -c "create database dfmm" >/dev/null
for r in anon authenticated service_role; do en_pg psql -X -q -h /tmp -p "$PORT" -d postgres -c "drop role if exists $r" >/dev/null 2>&1 || true; done
psql_local -f supabase/tests/emulation_locale.sql >/dev/null 2>&1
n=0
for f in supabase/migrations/[0-9]*.sql; do
  # Le vrai projet a une rotation réglée par Katana : sur une base neuve, retirer la carte qui n'est plus au jeu avant 0055.
  case "$(basename "$f")" in 0055_*) psql_local -c "update public.parametres set valeur = to_jsonb(replace(valeur #>> '{}', ', Canal d''Akh', '')) where cle = 'rotation_cartes'" >/dev/null;; esac
  psql_local -f "$f" >/dev/null 2>/tmp/dfmm-migration.err || { echo "ÉCHEC dans $f :"; cat /tmp/dfmm-migration.err; exit 1; }
  n=$((n+1))
done
echo "Base locale prête : $n migrations passées (dernière : $(basename "$f"))."

if [ -n "${1:-}" ]; then
  sortie=$(psql_local -f "$1" 2>&1 || true)
  if echo "$sortie" | grep -q "FIN DU TEST"; then
    echo "$sortie" | grep -o "FIN DU TEST.*"
    echo "$sortie" | grep -q "Tout est bon" || exit 1
  elif echo "$sortie" | grep -q "ERROR"; then echo "$sortie" | grep -A3 "ERROR"; exit 1
  else echo "Test terminé sans erreur (ancien format, tout annulé par rollback)."; fi
fi
