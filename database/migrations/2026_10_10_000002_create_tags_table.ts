import { Migration, Schema } from '@orieljs/framework'

export default class extends Migration {
  async up() {
    await Schema.create('tags', (t) => {
      t.id()
      t.string('name')
      t.string('slug').unique()
      t.timestamps()
    })

    await Schema.create('post_tag', (t) => {
      t.foreignId('post_id').constrained().cascadeOnDelete()
      t.foreignId('tag_id').constrained().cascadeOnDelete()
      t.primary(['post_id', 'tag_id'])
    })
  }

  async down() {
    await Schema.dropIfExists('post_tag')
    await Schema.dropIfExists('tags')
  }
}
