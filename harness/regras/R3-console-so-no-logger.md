# R3: `console` só no ponto único de log

**Regra:** em `api/src/` e `web/src/`, `console.*` só pode aparecer em `api/src/utils/logger.ts`,
em `api/src/main.ts` e em `api/src/jobs/`. Nas outras partes do código, nada de `console`.

**Por que:** o `CLAUDE.md` antigo mandava usar `console.log` para depurar e lembrar de tirar depois.
Sem ponto único, o log de depuração de um agente acaba commitado e polui a saída do servidor e do worker.
O código de hoje tinha `console.log` em `notification-service.ts`, `health.ts` e `errors.ts`; passaram
para `logger`.

**Verificação:** `scripts/gates/checks.mjs` (função `r3`), AST do TypeScript (`console.<método>`).

**Exemplo de violação:** `violacao/api/src/services/depuracao.ts.modelo`.
Para aplicar:

```bash
cp harness/regras/R3-console-so-no-logger/violacao/api/src/services/depuracao.ts.modelo api/src/services/depuracao.ts
npm run gates        # deve listar: R3 api/src/services/depuracao.ts (e G10, pois a função não é usada)
rm api/src/services/depuracao.ts
```
