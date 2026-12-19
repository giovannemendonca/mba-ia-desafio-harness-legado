import { loadConfig } from './config/env'
import { createServices } from './container'
import { createApp } from './http/app'
import { logger } from './utils/logger'

const config = loadConfig()
const app = createApp(createServices(config), { corsOrigin: config.CORS_ORIGIN, jwtSecret: config.JWT_SECRET })

app.listen(config.PORT, () => {
  logger.info(`API rodando em http://localhost:${config.PORT}`)
})
