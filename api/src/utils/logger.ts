// Ponto unico de log da API. Regra R3: console.* so aparece aqui, em main.ts e em jobs/.
export const logger = {
  info(message: string) {
    console.log(message)
  },
  error(message: string, detail?: unknown) {
    console.error(message, detail)
  },
}
