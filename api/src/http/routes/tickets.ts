import { Request, Router } from 'express'
import multer from 'multer'
import { asyncHandler } from '../errors'
import { AuthMiddleware, currentUser } from '../middlewares/auth'
import type { TicketService } from '../../services/ticket-service'
import type { AttachmentService } from '../../services/attachment-service'
import type { SuggestionService } from '../../services/suggestion-service'
import type { ReplyView, Ticket } from '../../domain/ticket'

export type TicketRouteServices = {
  tickets: TicketService
  attachments: AttachmentService
  suggestions: SuggestionService
}

// Query string como texto. Valores repetidos ou aninhados viram texto e caem na mesma validacao de antes.
const text = (value: unknown) => (value === undefined ? undefined : String(value))

function toTicketJson(t: Ticket) {
  return {
    id: t.id,
    title: t.title,
    description: t.description,
    status: t.status,
    category: t.category,
    priority: t.priority,
    triageStatus: t.triageStatus,
    customerId: t.customerId,
    assigneeId: t.assigneeId,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  }
}

function toReplyJson(r: ReplyView) {
  return {
    id: r.id,
    ticketId: r.ticketId,
    authorId: r.authorId,
    body: r.body,
    createdAt: r.createdAt.toISOString(),
    author: r.author,
  }
}

export function ticketRoutes({ tickets, attachments, suggestions }: TicketRouteServices, auth: AuthMiddleware) {
  const router = Router()
  const upload = multer({ storage: multer.memoryStorage() })

  router.use(auth.requireAuth)

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const result = await tickets.list(currentUser(req), { status: text(req.query.status), page: text(req.query.page) })
      res.json({ ...result, items: result.items.map(toTicketJson) })
    }),
  )

  router.post(
    '/',
    asyncHandler(async (req, res) => {
      const ticket = await tickets.create(currentUser(req), req.body)
      res.status(201).json(toTicketJson(ticket))
    }),
  )

  router.get(
    '/:id',
    asyncHandler(async (req, res) => {
      const ticket = await tickets.getDetails(currentUser(req), req.params.id)
      if (!ticket) throw new Error('chamado sumiu entre a checagem e a leitura')
      res.json({
        ...toTicketJson(ticket),
        replies: ticket.replies.map(toReplyJson),
        attachments: ticket.attachments,
      })
    }),
  )

  router.post(
    '/:id/assign',
    asyncHandler(async (req, res) => {
      const ticket = await tickets.assign(currentUser(req), req.params.id)
      res.json(toTicketJson(ticket))
    }),
  )

  router.post(
    '/:id/resolve',
    asyncHandler(async (req, res) => {
      const ticket = await tickets.resolve(currentUser(req), req.params.id)
      res.json(toTicketJson(ticket))
    }),
  )

  router.post(
    '/:id/replies',
    asyncHandler(async (req, res) => {
      const reply = await tickets.addReply(currentUser(req), req.params.id, req.body)
      res.status(201).json(toReplyJson(reply))
    }),
  )

  router.post(
    '/:id/attachments',
    upload.single('file'),
    asyncHandler(async (req: Request, res) => {
      const attachment = await attachments.upload(currentUser(req), req.params.id, req.file)
      res.status(201).json(attachment)
    }),
  )

  router.post(
    '/:id/suggest-reply',
    asyncHandler(async (req, res) => {
      const suggestion = await suggestions.suggest(currentUser(req), req.params.id)
      res.json({ suggestion })
    }),
  )

  return router
}
