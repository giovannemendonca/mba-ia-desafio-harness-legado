# Balcão

Central de chamados. Clientes abrem chamados, uma IA faz a triagem (categoria e prioridade) em segundo plano, atendentes assumem, respondem e resolvem, e o admin acompanha as estatísticas.

- `api/`: API em Express + Prisma e o worker de triagem.
- `web/`: front em React + Vite.
- `blackbox/`: testes caixa-preta da API (o contrato).
- `harness/`: regras próprias de gate, com exemplos de violação.
- `scripts/`: subida e derrubada por cópia (`scripts/harness/`) e os gates (`scripts/gates/`).

Para agentes, o ponto de entrada é o [AGENTS.md](AGENTS.md).

## Como rodar

### Pré-requisitos

- Node.js 22 ou superior
- Docker com `docker compose`
- Linux ou macOS (no Windows, use o WSL)

### Subir

Na raiz, a partir de um clone limpo:

```bash
npm run up
```

Esse comando instala as dependências (com `npm ci`, que respeita o `package-lock.json`), sobe o Postgres 16 desta cópia, roda as migrations, carrega a seed, sobe a API, o worker de triagem e o front, e ativa o hook de pre-commit. Não há outro passo. Pode rodar de novo sem derrubar antes: a seed é idempotente e os processos que já estão no ar são mantidos.

Ao final, a saída informa:

- o endereço da API (e do `/api/health`);
- o endereço do front;
- a URL do banco e o nome do projeto Docker desta cópia;
- a pasta de anexos desta cópia;
- o pid do worker e a pasta de logs.

Tudo isso também fica em `.balcao/instancia.json` (ignorado pelo git).

### Derrubar

```bash
npm run down
```

Derruba os processos (API, worker, front) e o Postgres que a subida desta cópia iniciou. As outras cópias não são afetadas. Os dados ficam no volume Docker da cópia.

### Duas cópias ao mesmo tempo

Cada worktree (`git worktree add ../copia-b`) sobe com `npm run up` e recebe o seu conjunto: portas (API a partir de 4410, front a partir de 5410, Postgres a partir de 5610), banco em um container Postgres próprio, pasta de anexos em `.balcao/anexos` e worker próprio. As portas 8000, 8090, 8091, 5432 e 16686 nunca são usadas pelo harness.

### Gates

```bash
npm run gates            # todas as regras, sem parar na primeira falha
npm run gates:tipo-lint  # só G1 e G2 (é o que o hook roda)
```

A saída termina com uma linha por violação, no formato `<ID> <arquivo>`. Dependência sem uso traz o nome da dependência no fim da linha (`G10 web/package.json axios`). O comando sai com código 1 se qualquer regra falhar.

### Testes

**Unitários** (não precisam de banco):

```bash
cd api && npm test
```

**Caixa-preta** (com a cópia no ar; a porta da API está em `.balcao/instancia.json`, campo `portas.api`):

```bash
cd blackbox && npm ci && API_URL=http://localhost:4410 npm test
```

**Integração** (usa um banco separado, `balcao_test`, dentro do Postgres da cópia). O nome do projeto Docker aparece na saída do `npm run up`:

```bash
docker compose -p <projeto> exec db psql -U balcao -c "CREATE DATABASE balcao_test"
cd api && DATABASE_URL=postgresql://balcao:balcao@localhost:<portas.db>/balcao_test npx prisma migrate deploy && npm run test:integration
```

## Contas da seed

| Papel | E-mail | Senha |
|---|---|---|
| admin | `admin@balcao.dev` | `Admin@123` |
| atendente | `agente@balcao.dev` | `Agente@123` |
| cliente | `cliente@balcao.dev` | `Cliente@123` |

## IA

Por padrão a API usa o modo fake (`AI_MODE=fake`), que classifica os chamados por palavras-chave e não precisa de chave nenhuma. Para usar a OpenAI, defina `AI_MODE=openai` e `OPENAI_API_KEY` no `api/.env` da cópia. O harness não grava chave em lugar nenhum e a regra R2 barra chave escrita no código.

## Gates

| ID | Regra | Ferramenta | Como aplicar a violação de exemplo |
|---|---|---|---|
| G1 | Zero erro de tipo em `api/` e `web/` | `tsc --noEmit` | (violações do kit cobrem) |
| G2 | Lint sem erro nem warning; variável ou import sem uso; `any` explícito | ESLint (`eslint.config.mjs`) | (violações do kit cobrem) |
| G3 | Testes unitários da API passam | Vitest | (violações do kit cobrem) |
| G4 | `api/src/http/` não importa Prisma nem `repositories/` | dependency-cruiser (`.dependency-cruiser.cjs`) | (violações do kit cobrem) |
| G5 | `process.env` só em `api/src/config/`; `import.meta.env` só em `web/src/config/` | AST do TypeScript | (violações do kit cobrem) |
| G6 | `api/src/services/` não importa express, multer nem `http/` (inclusive import de tipo) | dependency-cruiser | (violações do kit cobrem) |
| G7 | `openai` só em `api/src/integrations/` | dependency-cruiser | (violações do kit cobrem) |
| G8 | `web/` não importa arquivos de `api/` (inclusive de tipo) | dependency-cruiser | (violações do kit cobrem) |
| G9 | Nenhum import circular em `api/src/` nem `web/src/` | dependency-cruiser | (violações do kit cobrem) |
| G10 | Nenhum arquivo, export (inclusive de tipo) ou dependência sem uso em `api/` e `web/` | knip (`knip.json`) | (violações do kit cobrem) |
| R1 | Sem porta ou endereço fixo (`4000`, `5173`, `5432`, `localhost:NNNN`) fora de `config/` | AST do TypeScript | `harness/regras/R1-portas-fixas.md` |
| R2 | Sem chave no formato `sk-...` no código | busca por expressão regular | `harness/regras/R2-chave-no-codigo.md` |
| R3 | `console` só em `utils/logger.ts`, `main.ts` e `jobs/` | AST do TypeScript | `harness/regras/R3-console-so-no-logger.md` |

As violações de G1 a G10 do kit do curso rodam com `bash kit-gates/verificar.sh . "npm run gates --silent"`. Para as regras próprias, o `.md` de cada uma diz o comando que copia o exemplo, roda `npm run gates` e remove o exemplo.

Regra de fora da lista: qualquer comentário de supressão (`eslint-disable`, `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck`) e qualquer exclusão de arquivo de `api/src` ou `web/src` é violação. A única exceção é a de `api/src/config/` na G5, que define a própria regra.

## Decisões

**Isolamento das cópias.** Antes, o Balcão tinha quatro endereços fixos: a porta da API (4000) no `main.ts`, a origem do CORS (`localhost:5173`) no `app.ts`, o endereço da API no front e a pasta de anexos (`/tmp/balcao/uploads`). Agora:

- a porta, a origem do CORS, a pasta de anexos e a `DATABASE_URL` vêm de `api/src/config/env.ts`, e o `npm run up` escreve os valores da cópia em `api/.env`;
- o front chama `/api` (mesma origem) e o Vite encaminha para a API da cópia (`web/vite.config.ts`, variável `BALCAO_API_URL`);
- o worker lê a mesma configuração que a API, então cada cópia tem o seu;
- a seed deixou de falhar na segunda subida: usuários são `upsert` e chamados da seed só são criados se não existirem.

**Violações corrigidas (e não escondidas).** Nenhuma supressão de lint ou de tipo foi usada. Principais mudanças:

- a camada HTTP recebe os serviços por fábricas (`http/routes/*.ts`), e os repositórios recebem o cliente Prisma por construtor. `container.ts` monta tudo (G4);
- `AppError` (`domain/errors.ts`) substitui `HttpError` dentro dos serviços; a tradução para HTTP fica em `http/errors.ts` (G6);
- o upload recebe o arquivo já lido, sem `Request` do Express (G6);
- a sugestão de resposta da OpenAI saiu da rota e foi para `integrations/` (G7). Os dois textos de prompt eram diferentes; ficou o de `integrations/ai-client.ts`, que é o único que existe no código. O modo fake tem o mesmo texto de antes;
- `formatTicketRef` foi para `domain/` para quebrar o ciclo entre `ticket-service` e `notification-service` (G9);
- o front guarda cópias dos tipos de chamado em `web/src/domain/` (G8);
- `lodash` (API) e `axios` (front) saíram do `package.json` por não serem usados (G10); código morto (`legacy-sla.ts`, `formatCurrency`) foi removido;
- o `any` nos handlers e nos repositórios virou tipo do Prisma (`Prisma.*GetPayload`), `unknown` ou tipo de domínio (G2).

**Comportamento da API.** Rotas, corpos, status e mensagens de erro são os mesmos. A suíte caixa-preta do repositório base passa contra as duas cópias.

**Documentação para agentes.** O `CLAUDE.md` virou um ponteiro para o `AGENTS.md`, que é um índice curto com os comandos que existem de fato. Os erros cometidos pelos agentes durante o trabalho estão em `docs/incidentes.md`.

**Ferramentas de gate.** Escolhas: ESLint com typescript-eslint (G2), dependency-cruiser (G4, G6 a G9), knip (G10), Vitest (G3), tsc (G1) e um script de AST para G5 e para as regras próprias. Imports de tipo contam em G6 e G8 porque dependency-cruiser é configurado com `tsPreCompilationDeps`.

## Registro de incidentes

Ver [docs/incidentes.md](docs/incidentes.md).

## Problemas comuns

- **`npm run up` diz que a porta está ocupada**: o harness procura outra porta sozinho. Se a porta estiver presa por um processo seu de outra cópia, rode `npm run down` nessa cópia.
- **Chamado fica "Em triagem" para sempre**: o worker não está rodando. Veja `.balcao/logs/worker.log` e rode `npm run up` de novo.
- **Os anexos sumiram**: eles ficam em `.balcao/anexos` da cópia. Não estão em `/tmp`.
- **Gates falham sem motivo aparente**: rode `npm run gates` e leia as linhas; a mensagem `(ferramenta ... nao rodou: ...)` indica que uma ferramenta não iniciou (normalmente falta `npm ci` em `api/` ou `web/`).
