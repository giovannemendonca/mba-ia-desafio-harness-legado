import { PrismaClient } from '@prisma/client'

// Cria o cliente do Prisma para uma URL de banco. Quem chama (container.ts, jobs/) passa a configuracao.
export function createPrisma(databaseUrl: string, development: boolean) {
  return new PrismaClient({
    datasources: { db: { url: databaseUrl } },
    log: development ? ['warn', 'error'] : ['error'],
  })
}
