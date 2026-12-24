#!/usr/bin/env bash
# Tous les tests de la base, en une fois (audit du site, problème 9) : bash outils/tests-base.sh
# La base imitée est montée migration par migration. Un test « historique » (liste ci-dessous) vérifie un état que des
# migrations suivantes ont changé exprès : il est lancé juste après sa propre migration. Tous les autres sont lancés à la
# fin, sur la base complète. Un nouveau test qui ne passe plus à cause d'un changement voulu = l'ajouter à la liste.
# Rien ne sort de la machine ; chaque test annule tout ce qu'il fait.
set -euo pipefail
cd "$(dirname "$0")/.."
HISTORIQUES="0005 0010 0015 0016 0018 0025 0032 0033 0038 0040 0041 0060 0071 0092 0100"
bash outils/base-locale.sh --sql 'select 1' >/dev/null 2>&1 || bash outils/base-locale.sh >/dev/null
en_pg() {
  if [ "$(id -un)" = postgres ]; then "$@"
  elif [ "$(id -u)" = 0 ]; then su postgres -s /bin/bash -c "$(printf '%q ' "$@")"
  else sudo -u postgres "$@"; fi
}
sql() { en_pg psql -X -q -h /tmp -p 54329 "$@"; }
SORTIES=$(mktemp -d); trap 'rm -rf "$SORTIES"' EXIT

# lance <base> <test> : écrit « OK » ou « ÉCHEC » et la première ligne utile
lance() {
  local nom s; nom=$(basename "$2" _test.sql)
  s=$(sql -d "$1" < "$2" 2>&1 || true)
  if echo "$s" | grep -q "FIN DU TEST"; then
    if echo "$s" | grep -q "Tout est bon"; then echo "OK $nom"; else echo "ÉCHEC $nom : $(echo "$s" | grep -m1 -o 'FIN DU TEST.*' | cut -c1-600)"; fi
  elif echo "$s" | grep -q "ERROR"; then echo "ÉCHEC $nom : $(echo "$s" | grep -m1 ERROR | cut -c1-600)"
  else echo "OK $nom"; fi > "$SORTIES/$nom"
}

sql -d postgres -c "drop database if exists dfmm_tests" -c "create database dfmm_tests" >/dev/null 2>&1
sql -d dfmm_tests < supabase/tests/emulation_locale.sql >/dev/null 2>&1 || true
for f in supabase/migrations/[0-9]*.sql; do
  n=$(basename "$f" | cut -c1-4)
  case "$n" in 0055) sql -d dfmm_tests -c "update public.parametres set valeur = to_jsonb(replace(valeur #>> '{}', ', Canal d''Akh', '')) where cle = 'rotation_cartes'" >/dev/null;; esac
  sql -d dfmm_tests -v ON_ERROR_STOP=1 < "$f" >/dev/null 2>"$SORTIES/err" || { echo "ÉCHEC dans $f"; cat "$SORTIES/err"; exit 1; }
  case " $HISTORIQUES " in *" $n "*) lance dfmm_tests "$(ls supabase/tests/"$n"_*_test.sql)";; esac
done
rm -f "$SORTIES/err"

# Quatre copies de la base, un quart des tests sur chacune.
for i in 0 1 2 3; do sql -d postgres -c "drop database if exists dfmm_tests$i" -c "create database dfmm_tests$i template dfmm_tests" >/dev/null 2>&1; done
for i in 0 1 2 3; do
  ( k=0; for t in supabase/tests/*_test.sql; do
      n=$(basename "$t" | cut -c1-4); case " $HISTORIQUES " in *" $n "*) continue;; esac
      [ $((k % 4)) = "$i" ] && lance "dfmm_tests$i" "$t"; k=$((k+1))
    done ) &
done
wait
for i in "" 0 1 2 3; do sql -d postgres -c "drop database if exists dfmm_tests$i" >/dev/null 2>&1; done
cat "$SORTIES"/* | grep '^ÉCHEC' || true
echo "Tests de la base : $(cat "$SORTIES"/* | grep -c '^OK') réussis, $(cat "$SORTIES"/* | grep -c '^ÉCHEC' || true) en échec."
! grep -q '^ÉCHEC' "$SORTIES"/*
