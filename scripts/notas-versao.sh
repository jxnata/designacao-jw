#!/usr/bin/env bash
#
# Imprime a seção do CHANGELOG.md de uma versão. Usado pelo workflow de
# release: o texto vira a descrição do release e as notas que o app mostra
# em "Verificar atualizações".
#
# Uso: scripts/notas-versao.sh <X.Y.Z | vX.Y.Z>

set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
versao="${1:?Uso: scripts/notas-versao.sh <X.Y.Z>}"

awk -v cab="## [${versao#v}]" '
  index($0, cab) == 1 { dentro = 1; next }
  /^## / { dentro = 0 }
  dentro
' CHANGELOG.md | sed -e '/./,$!d'
