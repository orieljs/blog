import { Migration, Schema } from '@orieljs/framework'

export default class extends Migration {
  async up() {
    await Schema.create('posts', (t) => {
      t.id()
      t.foreignId('user_id').constrained().cascadeOnDelete()
      t.string('title')
      t.string('slug').unique()
      t.text('excerpt')
      t.longText('body')
      t.string('cover_path').nullable()
      // No date is a draft, a future date is scheduled, a past date is live.
      t.timestamp('published_at').nullable().index()
      // Set by posts:announce once the author has been told the post is live.
      t.timestamp('announced_at').nullable()
      t.timestamps()
      t.softDeletes()
    })
  }

  async down() {
    await Schema.dropIfExists('posts')
  }
}
