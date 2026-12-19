#!/usr/bin/env node
// Orquestrador dos gates do Balcao. Roda TODAS as verificacoes (sem parar na primeira falha)
// e termina com uma linha por violacao: "<ID> <arquivo>" (dependencia sem uso: "<ID> <package.json> <dependencia>").
// Sai com codigo 1 se qualquer regra falhar.
// Uso: node scripts/gates/index.mjs [--only G1,G2]
import { checks } from "./checks.mjs";

const argIndex = process.argv.indexOf("--only");
const onlyArg = argIndex > 0 ? process.argv[argIndex + 1] : undefined;
const only = onlyArg ? onlyArg.split(",").map((s) => s.trim()) : null;

const found = new Map();
const add = (id, file, extra = "") => {
  const line = extra ? `${id} ${file} ${extra}` : `${id} ${file}`;
  found.set(line, { id, line });
};

const ran = [];
for (const check of checks) {
  if (only && !only.includes(check.id)) continue;
  ran.push(check.id);
  try {
    for (const r of check.run()) add(r.id, r.file, r.extra);
  } catch (err) {
    // Ferramenta que nao consegue rodar conta como falha da propria regra.
    add(check.id, `(ferramenta ${check.tool} nao rodou: ${String(err.message).split("\n")[0]})`);
  }
}

const lines = [...found.values()].sort((a, b) => {
  const na = Number(a.id.slice(1)) || 0;
  const nb = Number(b.id.slice(1)) || 0;
  return na - nb || a.line.localeCompare(b.line);
});

for (const { line } of lines) console.log(line);
console.log("");
console.log(`Regras verificadas: ${ran.join(" ")}`);
if (lines.length === 0) {
  console.log("Gates: todas as regras passaram.");
  process.exit(0);
}
console.log(`Gates: ${lines.length} violacao(oes).`);
process.exit(1);
