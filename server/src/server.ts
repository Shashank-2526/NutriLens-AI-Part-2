import { createApp } from './app.js'
import { connectDatabase } from './config/database.js'
import { assertValidProductionEnv, env } from './config/env.js'
import { warmUpOllamaModel } from './services/voiceAgentService.js'

async function startServer() {
  assertValidProductionEnv()
  await connectDatabase()
  warmUpOllamaModel()

  const app = createApp()
  const server = app.listen(env.port, () => {
    console.log(`NutriLens API listening on http://127.0.0.1:${env.port}`)
  })

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `Port ${env.port} is already in use. Stop the existing process on port ${env.port} and retry.`,
      )
      process.exit(1)
    }
    throw err
  })
}

startServer().catch((err) => {
  console.error('Failed to start NutriLens server:', err)
  process.exit(1)
})
