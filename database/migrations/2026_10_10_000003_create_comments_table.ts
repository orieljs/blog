import { Migration, Schema } from '@orieljs/framework'

export default class extends Migration {
  async up() {
    await Schema.create('comments', (t) => {
      t.id()
      t.foreignId('post_id').constrained().cascadeOnDelete()
      t.foreignId('user_id').constrained().cascadeOnDelete()
      t.text('body')
      t.timestamps()
      // Moderation hides a comment by soft-deleting it.
      t.softDeletes()
    })
  }

  async down() {
    await Schema.dropIfExists('comments')
  }
}
