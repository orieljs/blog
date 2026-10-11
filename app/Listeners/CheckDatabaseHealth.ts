import { DB, DiagnosingHealth } from '@orieljs/framework'

/** /up checks the database: when the query fails, /up answers 500, so a load balancer stops sending traffic here. */
export class CheckDatabaseHealth {
  static listensTo = DiagnosingHealth

  async handle(): Promise<void> {
    await DB.select('select 1')
  }
}
