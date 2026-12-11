import mongoose from 'mongoose'
import { env } from './env.js'

export async function connectDatabase(): Promise<void> {
  mongoose.set('strictQuery', true)
  await mongoose.connect(env.mongoUri)

  try {
    const usersCol = mongoose.connection.db?.collection('users')
    if (usersCol) {
      const indexes = await usersCol.indexes()
      const staleGoogleIdx = indexes.find(
        (idx) => idx.name === 'googleId_1' && idx.unique,
      )
      if (staleGoogleIdx) {
        await usersCol.dropIndex('googleId_1')
        await usersCol.createIndex({ googleId: 1 })
      }
    }
  } catch {
    // Ignore if users collection does not exist yet
  }
}
