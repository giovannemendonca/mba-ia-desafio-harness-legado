# AGENTS.md

Porta de entrada para agentes no Balcão. Este arquivo é um índice: o detalhe está nos links do fim.

## Ambiente
- Rode tudo no WSL (Ubuntu), dentro do clone em `~/mba/balcao`. No Windows: `wsl -d Ubuntu -- bash -lc '...'`.
- Nunca rode comandos do repositório no shell do Windows (Git Bash ou PowerShell). Veja `docs/incidentes.md`, entrada 1.
- Pré-requisitos: Node 22+ e Docker com `docker compose`.
- Nunca fixe porta, endereço de API ou caminho de anexos no código. Use a configuração (regra R1).

## Subir e derrubar
- Subir esta cópia: `npm run up` (na raiz). Pode rodar de novo, sem derrubar antes.
- A saída informa API, front, banco e pasta de anexos desta cópia. A mesma informação fica em `.balcao/instancia.json`.
- Derrubar: `npm run down`. Derruba só o que a subida desta cópia iniciou.
- Contas da seed: `admin@balcao.dev` / `Admin@123`; `agente@balcao.dev` / `Agente@123`; `cliente@balcao.dev` / `Cliente@123`.
- A IA roda em modo fake (`AI_MODE=fake`). Nunca escreva chave de API no repositório (regra R2).

## Gates
- Todos os gates: `npm run gates`. Sai com código 1 se algo falhar e imprime uma linha por violação: `<ID> <arquivo>`.
- Só tipo e lint: `npm run gates:tipo-lint`.
- O hook de pre-commit (ativado pelo `npm run up`) roda G1 e G2 antes de cada commit. Não use `--no-verify`.
- Testar o hook: `npm run teste:hook` (tenta dois commits com problema e confere o código de saída).
- Confira código de saída em um script de arquivo, não com `$?` na linha de comando (`docs/incidentes.md`, entrada 3).
- G1 tipo (tsc) · G2 lint (eslint) · G3 testes unitários (vitest) · G4 `http/` sem Prisma nem repositórios · G5 `process.env` só em `config/` · G6 `services/` sem express, multer nem `http/` · G7 `openai` só em `integrations/` · G8 `web/` sem `api/` · G9 sem ciclo · G10 sem arquivo, export ou dependência sem uso.
- R1 sem porta ou endereço fixo · R2 sem chave de API no código · R3 `console` só em `utils/logger.ts`, `main.ts` e `jobs/`.

## Camadas da API (`api/src`)
- `http/`: rotas (fábricas que recebem os serviços), middlewares e tradução de `AppError` em resposta. Não importa repositório nem Prisma.
- `services/`: regras de negócio. Não importa express, multer nem `http/`. Erros são `AppError` (`domain/errors.ts`).
- `repositories/`: acesso ao banco via Prisma, com o cliente recebido por construtor.
- `integrations/`: cliente da OpenAI (único que importa `openai`) e modo fake.
- `container.ts`: monta repositórios e serviços. É o único ponto que liga as duas pontas.
- `config/env.ts`: único lugar que lê `process.env`.
- `jobs/triage-worker.ts`: worker de triagem, processo separado da API.

## Front (`web/src`)
- `config/env.ts`: único lugar que lê `import.meta.env`.
- O front chama `/api`; o Vite (`web/vite.config.ts`) encaminha para a API desta cópia.
- `domain/`: tipos copiados de `api/`. O front não importa nada de `api/` (G8).

## Banco, seed e testes
- Migrations: `cd api && npx prisma migrate deploy` (o `npm run up` já roda). Nunca edite migration já aplicada.
- Seed idempotente: `cd api && npm run seed` pode rodar quantas vezes for preciso.
- Unitários: `cd api && npm test` (ou `npm run gates`, que inclui G3).
- Caixa-preta, contra a cópia no ar: `cd blackbox && npm ci && API_URL=http://localhost:<portas.api> npm test`, com `portas.api` em `.balcao/instancia.json`.

## Commits
- Um commit por tarefa, com mensagem curta. Nunca commite `.env` nem `.balcao/`.

## Detalhe
- `README.md`: como rodar, gates, decisões.
- `harness/regras/`: regras próprias R1 a R3, com o exemplo de violação de cada uma.
- `docs/incidentes.md`: erros de agentes e a mudança no harness que impede a repetição.
