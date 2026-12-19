#!/usr/bin/env node
// npm run down: derruba o que a subida DESTA copia iniciou (API, worker, front e o Postgres da copia).
// Nao toca nas outras copias: cada uma tem o seu grupo de processos e o seu projeto docker.
import { ROOT, fail, log, readState, run, vivo, writeState } from "./lib.mjs";

const state = readState();
if (!state) {
  log("Nada registrado nesta cópia: nenhuma subida para derrubar.");
  process.exit(0);
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

for (const nome of ["worker", "web", "api"]) {
  const pid = state.processos?.[nome];
  if (!vivo(pid)) {
    log(`${nome}: já estava parado.`);
    continue;
  }
  // O processo foi iniciado como lider do proprio grupo: matar o grupo leva junto o tsx/vite filhos.
  try {
    process.kill(-pid, "SIGTERM");
  } catch {
    process.kill(pid, "SIGTERM");
  }
  for (let i = 0; i < 50 && vivo(pid); i++) await esperar(100);
  if (vivo(pid)) {
    try {
      process.kill(-pid, "SIGKILL");
    } catch {
      process.kill(pid, "SIGKILL");
    }
  }
  log(`${nome}: parado (pid ${pid}).`);
}

const envDb = { ...process.env, BALCAO_DB_PORT: String(state.portas?.db ?? 5610) };
if (run("docker", ["compose", "-p", state.projeto, "down"], { cwd: ROOT, env: envDb }).code !== 0) {
  fail(`não consegui derrubar o Postgres do projeto ${state.projeto}.`);
}
log(`banco (projeto docker ${state.projeto}): derrubado. Os dados ficam no volume da copia.`);

writeState({ ...state, processos: {} });
log("Balcão desta cópia derrubado.");
