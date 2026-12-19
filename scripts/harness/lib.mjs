// Biblioteca compartilhada por up.mjs e down.mjs. Cada copia (worktree) tem o seu estado em .balcao/instancia.json.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const STATE_DIR = path.join(ROOT, ".balcao");
export const STATE_FILE = path.join(STATE_DIR, "instancia.json");
export const LOG_DIR = path.join(STATE_DIR, "logs");
export const UPLOAD_DIR = path.join(STATE_DIR, "anexos");

// Portas que o harness nunca usa (o ambiente do desafio 12 ja as ocupa) e portas padrao do README.
export const RESERVADAS = new Set([8000, 8090, 8091, 5432, 16686, 4000, 5173]);
// Faixas de busca: API a partir de 4410, front a partir de 5410, Postgres a partir de 5610.
export const FAIXAS = { api: 4410, web: 5410, db: 5610 };

export function log(msg) {
  console.log(msg);
}

export function fail(msg) {
  console.error(`\nERRO: ${msg}`);
  process.exit(1);
}

export function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: "utf8", stdio: opts.quiet ? ["ignore", "pipe", "pipe"] : "inherit", ...opts });
  return { code: r.status, out: `${r.stdout ?? ""}${r.stderr ?? ""}` };
}

export function readState() {
  return existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, "utf8")) : null;
}

export function writeState(state) {
  mkdirSync(STATE_DIR, { recursive: true });
  writeFileSync(STATE_FILE, `${JSON.stringify(state, null, 2)}\n`);
}

export function projectName() {
  return `balcao-${createHash("sha1").update(ROOT).digest("hex").slice(0, 8)}`;
}

// Portas que as outras copias (worktrees) ja registraram: nao disputar com elas.
export function portasDeOutrasCopias() {
  const r = run("git", ["-C", ROOT, "worktree", "list", "--porcelain"], { quiet: true });
  const usadas = new Set();
  for (const line of r.out.split("\n")) {
    if (!line.startsWith("worktree ")) continue;
    const dir = line.slice("worktree ".length).trim();
    if (path.resolve(dir) === ROOT) continue;
    const file = path.join(dir, ".balcao", "instancia.json");
    if (!existsSync(file)) continue;
    const other = JSON.parse(readFileSync(file, "utf8"));
    for (const p of Object.values(other.portas ?? {})) usadas.add(p);
  }
  return usadas;
}

export function portaLivre(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once("error", () => resolve(false));
    srv.once("listening", () => srv.close(() => resolve(true)));
    srv.listen(port);
  });
}

// Primeira porta livre a partir da faixa, sem as reservadas e sem as de outras copias.
export async function escolherPorta(base, evitar) {
  for (let p = base; p < base + 400; p++) {
    if (RESERVADAS.has(p) || evitar.has(p)) continue;
    if (await portaLivre(p)) return p;
  }
  fail(`nenhuma porta livre a partir de ${base}`);
}

export function vivo(pid) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export function esperarPorta(port, timeoutMs = 60000) {
  return new Promise((resolve) => {
    const inicio = Date.now();
    const tentar = () => {
      const sock = net.connect(port, "127.0.0.1");
      sock.once("connect", () => {
        sock.destroy();
        resolve(true);
      });
      sock.once("error", () => {
        sock.destroy();
        if (Date.now() - inicio > timeoutMs) return resolve(false);
        setTimeout(tentar, 500);
      });
    };
    tentar();
  });
}

export const DB_URL = (port) => `postgresql://balcao:balcao@localhost:${port}/balcao`;
