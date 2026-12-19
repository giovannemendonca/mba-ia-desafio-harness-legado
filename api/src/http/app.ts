import express from 'express'
import cors from 'cors'
import { healthRoutes } from './routes/health'
import { authRoutes } from './routes/auth'
import { ticketRoutes } from './routes/tickets'
import { attachmentRoutes } from './routes/attachments'
import { statsRoutes } from './routes/stats'
import { errorHandler, notFoundHandler } from './errors'
import { createAuth } from './middlewares/auth'
import type { HealthService } from '../services/health-service'
import type { AuthService } from '../services/auth-service'
import type { TicketService } from '../services/ticket-service'
import type { AttachmentService } from '../services/attachment-service'
import type { SuggestionService } from '../services/suggestion-service'
import type { StatsService } from '../services/stats-service'

// Tudo que a camada HTTP usa. Quem monta os servicos (container.ts) passa aqui.
export type AppServices = {
  health: HealthService
  auth: AuthService
  tickets: TicketService
  attachments: AttachmentService
  suggestions: SuggestionService
  stats: StatsService
}

export type AppOptions = {
  corsOrigin: string
  jwtSecret: string
}

export function createApp(services: AppServices, options: AppOptions) {
  const app = express()
  const auth = createAuth(options.jwtSecret)

  app.use(cors({ origin: options.corsOrigin }))
  app.use(express.json())

  app.use('/api/health', healthRoutes(services.health))
  app.use('/api/auth', authRoutes(services.auth, auth))
  app.use('/api/tickets', ticketRoutes(services, auth))
  app.use('/api/attachments', attachmentRoutes(services.attachments, auth))
  app.use('/api/stats', statsRoutes(services.stats, auth))

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
