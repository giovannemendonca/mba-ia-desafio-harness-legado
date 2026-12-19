import type { Config } from './config/env'
import { createPrisma } from './repositories/prisma'
import { PrismaUserRepository } from './repositories/user-repository'
import { PrismaTicketRepository } from './repositories/ticket-repository'
import { PrismaReplyRepository } from './repositories/reply-repository'
import { PrismaAttachmentRepository } from './repositories/attachment-repository'
import { PrismaStatsRepository } from './repositories/stats-repository'
import { PrismaHealthRepository } from './repositories/health-repository'
import { AuthService } from './services/auth-service'
import { TicketService } from './services/ticket-service'
import { AttachmentService } from './services/attachment-service'
import { SuggestionService } from './services/suggestion-service'
import { StatsService } from './services/stats-service'
import { HealthService } from './services/health-service'

// Composicao: liga repositorios Prisma aos servicos. E o unico lugar que conhece as duas pontas.
export function createServices(config: Config) {
  const db = createPrisma(config.DATABASE_URL, config.NODE_ENV === 'development')
  const users = new PrismaUserRepository(db)
  const tickets = new PrismaTicketRepository(db)
  const replies = new PrismaReplyRepository(db)
  const attachments = new PrismaAttachmentRepository(db)
  const ai = { mode: config.AI_MODE, apiKey: config.OPENAI_API_KEY }

  const ticketService = new TicketService(tickets, replies)
  return {
    health: new HealthService(new PrismaHealthRepository(db)),
    auth: new AuthService(users),
    tickets: ticketService,
    attachments: new AttachmentService(attachments, ticketService, config.UPLOAD_DIR),
    suggestions: new SuggestionService(ticketService, users, ai),
    stats: new StatsService(new PrismaStatsRepository(db)),
  }
}
