# R2: nenhuma chave de API escrita no código

**Regra:** nenhum arquivo em `api/src`, `api/prisma`, `api/test`, `web/src`, `blackbox/tests` ou `scripts/`
pode conter texto no formato de chave da OpenAI (`sk-` seguido de 20 ou mais letras, números, `_` ou `-`).

**Por que:** a API tem modo `openai`, que exige `OPENAI_API_KEY`. A chave deve vir do `.env` local, que é
ignorado pelo git. Uma chave colada em código entra no histórico e vaza ao publicar o fork.

**Verificação:** `scripts/gates/checks.mjs` (função `r2`), busca por expressão regular no texto dos arquivos.

**Exemplo de violação:** `violacao/api/src/services/chave-exemplo.ts.modelo`. A chave do exemplo não é
real (não segue o formato de nenhuma chave emitida), só casa com o padrão.
Para aplicar:

```bash
cp harness/regras/R2-chave-no-codigo/violacao/api/src/services/chave-exemplo.ts.modelo api/src/services/chave-exemplo.ts
npm run gates        # deve listar: R2 api/src/services/chave-exemplo.ts
rm api/src/services/chave-exemplo.ts
```
