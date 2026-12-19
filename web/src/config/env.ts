// Unico lugar que le import.meta.env (regra G5). Vazio = mesma origem: o Vite encaminha /api
// para a API da propria copia (ver vite.config.ts), entao o front nunca fixa endereco de API.
export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? ''
