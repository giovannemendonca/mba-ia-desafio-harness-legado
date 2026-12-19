import { loadConfig } from '../config/env'
import { createPrisma } from '../repositories/prisma'
import { PrismaTicketRepository } from '../repositories/ticket-repository'
import { TriageService } from '../services/triage-service'
import { logger } from '../utils/logger'

const config = loadConfig()
const db = createPrisma(config.DATABASE_URL, config.NODE_ENV === 'development')
const triage = new TriageService(
  new PrismaTicketRepository(db),
  { mode: config.AI_MODE, apiKey: config.OPENAI_API_KEY },
  (message) => logger.info(message),
)

async function loop() {
  try {
    await triage.runOnce()
  } catch (err) {
    logger.error('erro no worker', err)
  }
  setTimeout(loop, config.TRIAGE_INTERVAL_MS)
}

logger.info(`worker de triagem rodando a cada ${config.TRIAGE_INTERVAL_MS}ms`)
loop()
