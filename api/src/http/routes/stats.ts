import { Router } from 'express'
import type { StatsService } from '../../services/stats-service'
import { AuthMiddleware } from '../middlewares/auth'
import { asyncHandler } from '../errors'

export function statsRoutes(stats: StatsService, auth: AuthMiddleware) {
  const router = Router()

  router.get(
    '/',
    auth.requireAuth,
    auth.requireRole('admin'),
    asyncHandler(async (_req, res) => {
      res.json(await stats.summary())
    }),
  )

  return router
}
