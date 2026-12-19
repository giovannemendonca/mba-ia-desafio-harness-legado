# R1: nada de porta ou endereço fixo no código

**Regra:** em `api/src/` e `web/src/`, fora das pastas `config/`, não pode haver número de porta
literal (`4000`, `5173`, `5432`) nem texto com endereço e porta (`localhost:4000`, `127.0.0.1:5173`).

**Por que:** o Balcão achava que era a única cópia no mundo. Um endereço fixo no código faz a segunda
worktree conversar com a API da primeira (ou com o banco dela). O harness dá portas por cópia pela
configuração (`PORT`, `BALCAO_WEB_PORT`, `BALCAO_API_URL`, `DATABASE_URL`), e o código só lê de lá.

**Achado que motivou a regra:** `app.ts` tinha `cors({ origin: 'http://localhost:5173' })` e o front tinha
`localhost:4000` como padrão. Ambos foram para a configuração.

**Verificação:** `scripts/gates/checks.mjs` (função `r1`), AST do TypeScript.

**Exemplo de violação:** `violacao/api/src/services/porta-fixa.ts.modelo`.
Para aplicar (e ver os gates falharem):

```bash
cp harness/regras/R1-portas-fixas/violacao/api/src/services/porta-fixa.ts.modelo api/src/services/porta-fixa.ts
npm run gates        # deve listar: R1 api/src/services/porta-fixa.ts
rm api/src/services/porta-fixa.ts
```
