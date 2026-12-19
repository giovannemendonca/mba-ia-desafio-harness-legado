import { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import type { CurrentUser } from '../../domain/ticket'

declare module 'express-serve-static-core' {
  interface Request {
    user?: CurrentUser
  }
}

// Usuario autenticado. So deve ser chamado em rotas que passaram por requireAuth.
export function currentUser(req: Request): CurrentUser {
  if (!req.user) throw new Error('rota sem requireAuth')
  return req.user
}

export type AuthMiddleware = ReturnType<typeof createAuth>

// Autenticacao JWT. O segredo vem da configuracao, passado na criacao do middleware.
export function createAuth(secret: string) {
  function signToken(user: { id: string; role: string }) {
    return jwt.sign({ sub: user.id, role: user.role }, secret, { expiresIn: '8h' })
  }

  function requireAuth(req: Request, res: Response, next: NextFunction) {
    const header = req.headers.authorization
    if (!header || !header.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'unauthorized', message: 'Token ausente' })
    }
    try {
      const payload = jwt.verify(header.slice(7), secret) as jwt.JwtPayload
      req.user = { id: String(payload.sub), role: payload.role as CurrentUser['role'] }
      next()
    } catch {
      return res.status(401).json({ error: 'unauthorized', message: 'Token inválido' })
    }
  }

  function requireRole(...roles: string[]) {
    return (req: Request, res: Response, next: NextFunction) => {
      const user = req.user
      if (!user || !roles.includes(user.role)) {
        return res.status(403).json({ error: 'forbidden', message: 'Sem permissão' })
      }
      next()
    }
  }

  return { signToken, requireAuth, requireRole }
}
