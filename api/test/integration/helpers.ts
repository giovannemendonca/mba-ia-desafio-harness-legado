import { createPrisma } from '../../src/repositories/prisma'

// Banco de testes: a URL vem do vitest.integration.config.mts (DATABASE_URL_TEST).
export const prisma = createPrisma(process.env.DATABASE_URL ?? '', false)

export async function cleanDatabase() {
  await prisma.attachment.deleteMany()
  await prisma.reply.deleteMany()
  await prisma.ticket.deleteMany()
  await prisma.user.deleteMany()
}
