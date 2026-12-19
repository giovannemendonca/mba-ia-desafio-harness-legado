// Verificacoes de cada regra. Cada check devolve [{ id, file, extra? }].
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const rel = (p) => path.relative(ROOT, p).split(path.sep).join("/");
const rootBin = (name) => path.join(ROOT, "node_modules", ".bin", name);
const apiBin = (name) => path.join(ROOT, "api", "node_modules", ".bin", name);

function run(cmd, args, cwd = ROOT) {
  const r = spawnSync(cmd, args, { cwd, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  if (r.error) throw r.error;
  return { code: r.status, out: `${r.stdout || ""}${r.stderr || ""}` };
}

function walk(dir, exts, out = []) {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walk(p, exts, out);
    else if (exts.some((e) => name.endsWith(e))) out.push(p);
  }
  return out;
}

const API_SRC = path.join(ROOT, "api", "src");
const WEB_SRC = path.join(ROOT, "web", "src");

// G1: erro de tipo em api/ e web/ (tsc --noEmit).
function g1() {
  const out = [];
  for (const proj of ["api", "web"]) {
    const tsc = path.join(ROOT, proj, "node_modules", "typescript", "bin", "tsc");
    const r = run(process.execPath, [tsc, "-p", "tsconfig.json", "--noEmit", "--pretty", "false"], path.join(ROOT, proj));
    for (const line of r.out.split("\n")) {
      const m = line.match(/^(.+?)\((\d+),(\d+)\): error TS/);
      if (m) out.push({ id: "G1", file: `${proj}/${m[1].replace(/\\/g, "/")}` });
    }
    if (r.code !== 0 && !out.some((o) => o.file.startsWith(`${proj}/`))) {
      throw new Error(`tsc de ${proj} saiu com ${r.code} sem linhas de erro: ${r.out.slice(0, 200)}`);
    }
  }
  return out;
}

// G2: lint sem erro e sem warning em api/ e web/ (eslint.config.mjs na raiz).
function g2() {
  const r = run(rootBin("eslint"), ["-f", "json", "api/src", "web/src"]);
  const data = JSON.parse(r.out.slice(r.out.indexOf("[")));
  return data.filter((f) => f.messages.length > 0).map((f) => ({ id: "G2", file: rel(f.filePath) }));
}

// G3: testes unitarios da API (api/src/**/*.test.ts) rodam e passam.
function g3() {
  const dir = mkdtempSync(path.join(tmpdir(), "balcao-g3-"));
  const outFile = path.join(dir, "vitest.json");
  try {
    run(apiBin("vitest"), ["run", "--reporter=json", `--outputFile=${outFile}`], path.join(ROOT, "api"));
    const data = JSON.parse(readFileSync(outFile, "utf8"));
    return data.testResults.filter((t) => t.status !== "passed").map((t) => ({ id: "G3", file: rel(t.name) }));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// G4, G6, G7, G8 e G9: dependency-cruiser (regras em .dependency-cruiser.cjs; o nome da regra comeca com o ID).
let depCache;
function depcruise() {
  if (depCache) return depCache;
  const r = run(rootBin("depcruise"), ["--config", ".dependency-cruiser.cjs", "-T", "json", "api/src", "web/src"]);
  const data = JSON.parse(r.out);
  depCache = [];
  for (const v of data.summary.violations) {
    const id = v.rule.name.match(/^(G\d+)-/)?.[1];
    if (id) depCache.push({ id, file: v.from });
  }
  return depCache;
}
const depRule = (id) => () => depcruise().filter((r) => r.id === id);

// G5: process.env so em api/src/config/; import.meta.env so em web/src/config/ (AST do TypeScript).
function g5() {
  const out = [];
  const scan = (root, configDir, isForbidden) => {
    for (const file of walk(root, [".ts", ".tsx"])) {
      if (file.startsWith(configDir + path.sep)) continue;
      const kind = file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
      const sf = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, kind);
      let hit = false;
      const visit = (node) => {
        if (hit) return;
        if (isForbidden(node, sf)) hit = true;
        ts.forEachChild(node, visit);
      };
      visit(sf);
      if (hit) out.push({ id: "G5", file: rel(file) });
    }
  };
  const processEnv = (node, sf) => ts.isPropertyAccessExpression(node) && /^(globalThis\.)?process\.env$/.test(node.getText(sf));
  const importMetaEnv = (node, sf) => ts.isPropertyAccessExpression(node) && node.getText(sf) === "import.meta.env";
  scan(API_SRC, path.join(API_SRC, "config"), processEnv);
  scan(WEB_SRC, path.join(WEB_SRC, "config"), importMetaEnv);
  return out;
}

// G10: arquivo, export (inclusive de tipo) ou dependencia declarada sem uso (knip).
function g10() {
  const r = run(rootBin("knip"), ["--workspace", "api", "--workspace", "web", "--reporter", "json", "--no-exit-code"]);
  const data = JSON.parse(r.out.slice(r.out.indexOf("{")));
  const out = [];
  for (const issue of data.issues) {
    const file = issue.file;
    if (!/^(api|web)\//.test(file)) continue;
    if (issue.files?.length) out.push({ id: "G10", file });
    if (issue.exports?.length || issue.types?.length) out.push({ id: "G10", file });
    for (const d of [...(issue.dependencies ?? []), ...(issue.devDependencies ?? [])]) {
      out.push({ id: "G10", file, extra: d.name });
    }
  }
  return out;
}

// Regras proprias (documentadas em harness/regras/). Cada uma tem um exemplo de violacao versionado.
const isConfig = (file) => file.includes(`${path.sep}config${path.sep}`);
const parseTs = (file) =>
  ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
function visitAll(node, fn) {
  if (fn(node)) return true;
  return ts.forEachChild(node, (child) => (visitAll(child, fn) ? true : undefined)) ?? false;
}

// R1: porta ou endereco fixo no codigo (impede a segunda copia de subir). Config fica de fora.
function r1() {
  const ports = new Set([4000, 5173, 5432]);
  const addr = /(localhost|127\.0\.0\.1|0\.0\.0\.0):\d{2,5}/;
  const out = [];
  for (const file of [...walk(API_SRC, [".ts", ".tsx"]), ...walk(WEB_SRC, [".ts", ".tsx"])]) {
    if (isConfig(file)) continue;
    const sf = parseTs(file);
    const hit = visitAll(sf, (node) => {
      if (ts.isNumericLiteral(node) && ports.has(Number(node.text))) return true;
      if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) && addr.test(node.text)) return true;
      return false;
    });
    if (hit) out.push({ id: "R1", file: rel(file) });
  }
  return out;
}

// R2: chave de API escrita no codigo (formato sk-...). Segredo nao entra no repositorio.
function r2() {
  const key = /\bsk-[A-Za-z0-9_-]{20,}/;
  const dirs = [path.join(ROOT, "api", "src"), path.join(ROOT, "api", "prisma"), path.join(ROOT, "api", "test"), WEB_SRC, path.join(ROOT, "blackbox", "tests"), path.join(ROOT, "scripts")];
  const out = [];
  for (const dir of dirs) {
    for (const file of walk(dir, [".ts", ".tsx", ".mjs", ".js", ".cjs", ".json", ".env", ".example"])) {
      if (key.test(readFileSync(file, "utf8"))) out.push({ id: "R2", file: rel(file) });
    }
  }
  return out;
}

// R3: console.* fora do ponto unico de log (utils/logger.ts), de main.ts e de jobs/.
function r3() {
  const out = [];
  for (const file of [...walk(API_SRC, [".ts", ".tsx"]), ...walk(WEB_SRC, [".ts", ".tsx"])]) {
    const allowed = file.endsWith(`${path.sep}utils${path.sep}logger.ts`) || file.endsWith(`${path.sep}main.ts`) || file.includes(`${path.sep}jobs${path.sep}`);
    if (allowed) continue;
    const sf = parseTs(file);
    const hit = visitAll(sf, (node) => ts.isPropertyAccessExpression(node) && node.expression.getText(sf) === "console");
    if (hit) out.push({ id: "R3", file: rel(file) });
  }
  return out;
}

export const checks = [
  { id: "G1", tool: "tsc", run: g1 },
  { id: "G2", tool: "eslint", run: g2 },
  { id: "G3", tool: "vitest", run: g3 },
  { id: "G4", tool: "dependency-cruiser", run: depRule("G4") },
  { id: "G5", tool: "ts-ast", run: g5 },
  { id: "G6", tool: "dependency-cruiser", run: depRule("G6") },
  { id: "G7", tool: "dependency-cruiser", run: depRule("G7") },
  { id: "G8", tool: "dependency-cruiser", run: depRule("G8") },
  { id: "G9", tool: "dependency-cruiser", run: depRule("G9") },
  { id: "G10", tool: "knip", run: g10 },
  { id: "R1", tool: "ts-ast", run: r1 },
  { id: "R2", tool: "regex", run: r2 },
  { id: "R3", tool: "ts-ast", run: r3 },
];
