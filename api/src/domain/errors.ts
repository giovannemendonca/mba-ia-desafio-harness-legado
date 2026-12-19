// Erro de negocio com status e codigo. Os servicos lancam AppError; a camada HTTP so o traduz
// para a resposta {"error", "message"} (ver http/errors.ts). Servicos nao importam nada de http/.
export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}
