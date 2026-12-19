# Registro de incidentes

Cada entrada é um erro real cometido por um agente (ou pela configuração escrita por um agente) durante
a construção deste harness. A mudança no harness que impede a repetição é um gate, um hook, um script
ou um documento, e aparece no commit indicado.

## 1. Comandos rodados no shell do Windows criaram arquivos fora do clone

- **O que aconteceu:** ao escrever os scripts de gate, parte dos comandos foi executada no shell do Windows
  (Git Bash) em vez do WSL. Um `mkdir -p ~/mba/balcao/...` criou `C:\Users\<usuário>\mba\`, e os arquivos
  `scripts/gates/*.mjs` foram gravados em outro lugar. Um `sed -i` atingiu um arquivo da pasta do usuário,
  não do clone. A execução seguinte falhou com "Cannot find module".
- **Mudança no harness:** `AGENTS.md`, seção "Ambiente": rodar tudo no WSL, com `wsl -d Ubuntu -- bash -lc '...'`,
  e nunca no shell do Windows.
- **Commit:** `aacabf2`

## 2. Gate G4, G6 e G7 cego para pacotes externos

- **O que aconteceu:** a primeira configuração do dependency-cruiser usava `^node_modules/...` como caminho
  e `includeOnly`. Pacotes externos aparecem em `api/node_modules/...`, e `includeOnly` os tirava do grafo.
  Resultado: `routes/tickets.ts` importava `openai` e nenhum gate reclamava. Percebido na linha de base
  (G7 não aparecia). A configuração foi corrigida antes do primeiro commit de gates. Os testes também
  estavam fora do `exclude`, o que escondia imports de tipo nos `*.test.ts` de `services/` (G6).
- **Mudança no harness:** caminhos `^(api/)?node_modules/...`, sem `includeOnly` nem `exclude`.
- **Commit:** `8488797`

## 3. Checagem de código de saída com `$?` na linha de comando deu falso alarme

- **O que aconteceu:** para conferir se o hook bloqueava um commit, foi rodado `git commit ...; echo "rc=$?"`
  na linha de comando. Saiu `rc=0` e nenhum commit novo, o que parecia um hook que não bloqueava. Rodando
  a mesma sequência de dentro de um arquivo de script, o gate saiu com 1, o `git commit` saiu com 1 e o
  HEAD ficou igual. Ou seja, o hook funcionava e o `$?` da linha de comando não era o do comando.
- **Mudança no harness:** `scripts/harness/testa-hook.sh`, exposto como `npm run teste:hook`. Ele tenta dois
  commits com problema (erro de tipo e variável sem uso), confere o código de saída e se o HEAD mudou.
  O `AGENTS.md` manda conferir código de saída em arquivo de script.
- **Commit:** `412a8d4`

## 4. Hook dizia "gates falharam" quando o Node não estava no PATH

- **O que aconteceu:** um commit feito num shell sem o Node no PATH foi bloqueado com a mensagem de que os
  gates de tipo e lint falharam. Os gates nunca rodaram (`node: command not found`), e a mensagem induzia a
  procurar erro de tipo no código.
- **Mudança no harness:** `.githooks/pre-commit` verifica `command -v node` antes e diz o motivo do bloqueio.
- **Commit:** `60b0d25`
