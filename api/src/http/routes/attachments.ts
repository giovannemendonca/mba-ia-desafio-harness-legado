import { Router } from 'express'
import type { AttachmentService } from '../../services/attachment-service'
import { AuthMiddleware, currentUser } from '../middlewares/auth'
import { asyncHandler } from '../errors'

export function attachmentRoutes(attachments: AttachmentService, auth: AuthMiddleware) {
  const router = Router()

  router.get(
    '/:id/download',
    auth.requireAuth,
    asyncHandler(async (req, res) => {
      const { attachment, filePath } = await attachments.getForDownload(currentUser(req), req.params.id)
      const asciiName = attachment.originalName.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '')
      res.setHeader('Content-Type', attachment.mimeType)
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(attachment.originalName)}`,
      )
      res.sendFile(filePath)
    }),
  )

  return router
}
