import { z } from 'zod'

// Unico lugar que le process.env (regra G5). O resto do codigo recebe os valores por parametro.
// Os padroes abaixo valem so para rodar sem o harness; o harness (npm run up) sempre define tudo.
const schema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL é obrigatória'),
  PORT: z.coerce.number().int().positive().default(4000),
  JWT_SECRET: z.string().min(1).default('dev-secret'),
  AI_MODE: z.enum(['fake', 'openai']).default('fake'),
  OPENAI_API_KEY: z.string().default(''),
  UPLOAD_DIR: z.string().min(1).default('/tmp/balcao/uploads'),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  TRIAGE_INTERVAL_MS: z.coerce.number().int().positive().default(2000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
})

export type Config = z.infer<typeof schema>

export function loadConfig(source: NodeJS.ProcessEnv = process.env): Config {
  return schema.parse(source)
}
