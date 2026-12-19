import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// O harness (npm run up) define a porta do front e a API desta copia. Os padroes valem so sem o harness.
// O front chama /api e o Vite encaminha para a API da propria copia: nada de endereco fixo no codigo.
const webPort = Number(process.env.BALCAO_WEB_PORT ?? 5173)
const apiTarget = process.env.BALCAO_API_URL ?? 'http://localhost:4000'

export default defineConfig({
  plugins: [react()],
  server: {
    port: webPort,
    strictPort: true,
    proxy: {
      '/api': { target: apiTarget },
    },
  },
})
