#!/usr/bin/env bash
# Testa o hook de pre-commit desta copia (npm run teste:hook).
# Dois commits com problema devem ser BLOQUEADOS: erro de tipo e variavel sem uso.
# Confere o codigo de saida do git commit e se o HEAD nao mudou. Desfaz tudo ao final.
set -u
cd "$(git rev-parse --show-toplevel)" || exit 1

ALVO=api/src/services/teste-hook.ts
falhas=0

conferir() {
  local descricao=$1 conteudo=$2 antes depois rc
  printf '%b' "$conteudo" > "$ALVO"
  git add "$ALVO"
  antes=$(git rev-parse HEAD)
  git commit -q -m "teste do hook" > /dev/null 2>&1
  rc=$?
  depois=$(git rev-parse HEAD)
  git reset -q
  rm -f "$ALVO"
  if [ "$rc" -ne 0 ] && [ "$antes" = "$depois" ]; then
    echo "OK    bloqueado: $descricao"
  else
    echo "FALHA não bloqueado: $descricao (rc=$rc)"
    falhas=1
  fi
}

conferir "erro de tipo" "export const total: number = 'muitos'\n"
conferir "variável sem uso" "export function f(): number {\n  const sobra = 1\n  return 2\n}\n"

echo ""
echo "Configuração do hook:"
echo "  core.hooksPath = $(git config --get core.hooksPath || echo '(não configurado: rode npm run up)')"
echo "  o hook roda: $(grep -o 'G1,G2' .githooks/pre-commit | head -1) (tipo e lint)"

if [ "$falhas" -eq 0 ]; then
  echo ""
  echo "Hook OK."
fi
exit "$falhas"
