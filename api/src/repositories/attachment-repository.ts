import type { Attachment, PrismaClient } from '@prisma/client'

type NewAttachment = {
  ticketId: string
  uploaderId: string
  originalName: string
  storedName: string
  mimeType: string
  sizeBytes: number
}

export interface AttachmentRepository {
  create(data: NewAttachment): Promise<Attachment>
  findById(id: string): Promise<Attachment | null>
}

export class PrismaAttachmentRepository implements AttachmentRepository {
  constructor(private db: PrismaClient) {}

  create(data: NewAttachment) {
    return this.db.attachment.create({ data })
  }

  findById(id: string) {
    return this.db.attachment.findUnique({ where: { id } })
  }
}
