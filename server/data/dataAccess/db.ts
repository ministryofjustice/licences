import { Pool, PoolClient } from 'pg'
import fs from 'fs'

import logger from '../../../log'
import config from '../../config'

export default class Db {
  private readonly pool: Pool

  constructor() {
    this.pool = new Pool({
      user: config.db.username,
      host: config.db.server,
      database: config.db.database,
      password: config.db.password,
      port: config.db.port,
      ssl:
        config.db.sslEnabled === 'true'
          ? {
              ca: fs.readFileSync('root.cert'),
              rejectUnauthorized: config.production,
            }
          : false,
    })

    this.pool.on('error', (error) => {
      logger.error({ stack: error.stack }, 'Unexpected error on idle client')
    })
  }

  query(text, params?): Promise<{ rows?: any[]; rowCount?: number }> {
    return this.pool.query(text, params)
  }

  async inTransaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const result = await callback(client)
      await client.query('COMMIT')
      return result
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }
}
