#!/usr/bin/env node
// npm run up: sobe o Balcao desta copia (worktree) do zero: banco, migrations, seed, API, worker e front.
// Cada copia ganha portas, banco (container proprio), pasta de anexos e worker proprios. Rodar de novo funciona.
import { spawn } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, openSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  DB_URL,
  FAIXAS,
  LOG_DIR,
  ROOT,
  UPLOAD_DIR,
  escolherPorta,
  esperarPorta,
  fail,
  log,
  portaLivre,
  portasDeOutrasCopias,
  projectName,
  readState,
  run,
  vivo,
  writeState,
  RESERVADAS,
} from "./lib.mjs";

const API = path.join(ROOT, "api");
const WEB = path.join(ROOT, "web");
const bin = (dir, name) => path.join(dir, "node_modules", ".bin", name);

const [major] = process.versions.node.split(".").map(Number);
if (major < 22) fail(`Node 22 ou superior é necessário (esta sessão tem ${process.versions.node}).`);
if (run("docker", ["compose", "version"], { quiet: true }).code !== 0) fail("Docker com 'docker compose' não encontrado.");
if (run("docker", ["info"], { quiet: true }).code !== 0) fail("O Docker não está rodando.");

// 1. Dependencias: npm ci respeita o package-lock (npm install reescreveria os metadados).
for (const dir of [ROOT, API, WEB]) {
  if (existsSync(path.join(dir, "node_modules"))) continue;
  log(`Instalando dependências em ${path.relative(ROOT, dir) || "."} (npm ci)...`);
  if (run("npm", ["ci", "--no-audit", "--no-fund"], { cwd: dir }).code !== 0) fail(`npm ci falhou em ${dir}`);
}
run(bin(API, "prisma"), ["generate"], { cwd: API, quiet: true });

// 2. Portas: mantem as da subida anterior se ainda forem suas; senao escolhe outras livres.
const project = projectName();
const anterior = readState() ?? { portas: {}, processos: {} };
const outras = portasDeOutrasCopias();
const portas = {};
const dbRodando = run("docker", ["compose", "-p", project, "ps", "-q", "db"], { quiet: true, cwd: ROOT }).out.trim() !== "";
for (const k of ["api", "web", "db"]) {
  const antiga = anterior.portas?.[k];
  const minha = antiga && !outras.has(antiga) && !RESERVADAS.has(antiga) && (vivo(anterior.processos?.[k]) || (k === "db" && dbRodando) || (await portaLivre(antiga)));
  portas[k] = minha ? antiga : await escolherPorta(FAIXAS[k], new Set([...outras, ...Object.values(portas)]));
}
const urlApi = `http://localhost:${portas.api}`;
const urlWeb = `http://localhost:${portas.web}`;
const dbUrl = DB_URL(portas.db);

// 3. Arquivos locais desta copia (ignorados pelo git).
mkdirSync(UPLOAD_DIR, { recursive: true });
mkdirSync(LOG_DIR, { recursive: true });
writeFileSync(
  path.join(API, ".env"),
  [
    `DATABASE_URL=${dbUrl}`,
    `PORT=${portas.api}`,
    `CORS_ORIGIN=${urlWeb}`,
    `UPLOAD_DIR=${UPLOAD_DIR}`,
    "JWT_SECRET=dev-secret",
    "AI_MODE=fake",
    "OPENAI_API_KEY=",
    "TRIAGE_INTERVAL_MS=2000",
    "",
  ].join("\n"),
);

// 4. Hook do Git desta copia (vale para o clone e para as worktrees).
run("git", ["-C", ROOT, "config", "core.hooksPath", ".githooks"], { quiet: true });
const hook = path.join(ROOT, ".githooks", "pre-commit");
if (existsSync(hook)) chmodSync(hook, 0o755);

// 5. Banco desta copia: um Postgres proprio, com a porta escolhida.
log(`Banco (Postgres 16) na porta ${portas.db}...`);
const envDb = { ...process.env, BALCAO_DB_PORT: String(portas.db) };
if (run("docker", ["compose", "-p", project, "up", "-d", "--wait", "db"], { cwd: ROOT, env: envDb }).code !== 0) {
  fail("não consegui subir o Postgres desta copia (docker compose).");
}

// 6. Migrations e seed (a seed e idempotente).
const envApi = { ...process.env, DATABASE_URL: dbUrl, UPLOAD_DIR, JWT_SECRET: "dev-secret", AI_MODE: "fake" };
if (run(bin(API, "prisma"), ["migrate", "deploy"], { cwd: API, env: envApi }).code !== 0) fail("prisma migrate deploy falhou.");
if (run(bin(API, "tsx"), ["prisma/seed.ts"], { cwd: API, env: envApi }).code !== 0) fail("a seed falhou.");

// 7. Processos desta copia. Cada um vira um grupo de processos (detached) para o down derrubar tudo.
const processos = { ...anterior.processos };
function iniciar(nome, cmd, args, cwd, env) {
  if (vivo(processos[nome])) {
    log(`${nome}: já está rodando (pid ${processos[nome]}).`);
    return;
  }
  const fd = openSync(path.join(LOG_DIR, `${nome}.log`), "a");
  const child = spawn(cmd, args, { cwd, env, detached: true, stdio: ["ignore", fd, fd] });
  child.unref();
  processos[nome] = child.pid;
  log(`${nome}: iniciado (pid ${child.pid}).`);
}

const envServicos = { ...process.env, DATABASE_URL: dbUrl, PORT: String(portas.api), CORS_ORIGIN: urlWeb, UPLOAD_DIR, JWT_SECRET: "dev-secret", AI_MODE: "fake", OPENAI_API_KEY: "", TRIAGE_INTERVAL_MS: "2000" };
iniciar("api", bin(API, "tsx"), ["src/main.ts"], API, envServicos);
iniciar("worker", bin(API, "tsx"), ["src/jobs/triage-worker.ts"], API, envServicos);
iniciar("web", bin(WEB, "vite"), ["--port", String(portas.web), "--strictPort"], WEB, {
  ...process.env,
  BALCAO_WEB_PORT: String(portas.web),
  BALCAO_API_URL: urlApi,
});

// 8. Espera a API e o front responderem.
if (!(await esperarPorta(portas.api))) fail(`a API não respondeu na porta ${portas.api}. Veja ${path.join(LOG_DIR, "api.log")}`);
const health = await fetch(`${urlApi}/api/health`).then((r) => r.status).catch(() => 0);
if (health !== 200) fail(`/api/health respondeu ${health}. Veja ${path.join(LOG_DIR, "api.log")}`);
if (!(await esperarPorta(portas.web))) fail(`o front não respondeu na porta ${portas.web}. Veja ${path.join(LOG_DIR, "web.log")}`);

// 9. Registro desta copia (usado pelo down e pelas outras copias ao escolher portas).
writeState({ projeto: project, criadoEm: new Date().toISOString(), portas, processos, anexos: UPLOAD_DIR });

log("");
log("Balcão no ar nesta cópia:");
log(`  API:            ${urlApi}   (health: ${urlApi}/api/health)`);
log(`  Front:          ${urlWeb}`);
log(`  Banco:          ${dbUrl}   (projeto docker ${project})`);
log(`  Anexos:         ${UPLOAD_DIR}`);
log(`  Worker:         pid ${processos.worker}   (logs em ${path.relative(ROOT, LOG_DIR)}/)`);
log("  Contas da seed: admin@balcao.dev / Admin@123 | agente@balcao.dev / Agente@123 | cliente@balcao.dev / Cliente@123");
log("  Derrubar esta cópia: npm run down");
