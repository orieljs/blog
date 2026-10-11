import { Migration, Schema } from '@orieljs/framework'

export default class extends Migration {
  async up() {
    await Schema.table('users', (t) => {
      t.boolean('is_admin').default(false)
    })
  }

  async down() {
    await Schema.table('users', (t) => {
      t.dropColumn('is_admin')
    })
  }
}
