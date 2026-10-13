import { RefreshDatabase } from '@orieljs/framework/testing'
import { test } from 'vitest'
import { Post } from '../../app/Models/Post'
import { Tag } from '../../app/Models/Tag'
import { User } from '../../app/Models/User'
import { TestCase } from '../TestCase'

const t = TestCase.boot({ uses: [RefreshDatabase] })

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000)

test("a tag's page lists its published posts, newest first", async () => {
  const author = await User.factory().create({ name: 'Priya Raman' })
  const [queues, testing] = [await Tag.factory().create({ name: 'Queues' }), await Tag.factory().create({ name: 'Testing' })]
  const older = await Post.factory().for(author, 'author').create({ title: 'Older', published_at: daysAgo(4) })
  const newer = await Post.factory().for(author, 'author').create({ title: 'Newer', published_at: daysAgo(2) })
  const draft = await Post.factory().draft().create({ title: 'A draft' })
  const elsewhere = await Post.factory().create({ title: 'Elsewhere' })
  for (const post of [older, newer, draft]) await post.tags().sync([queues.id])
  await elsewhere.tags().sync([testing.id])
  await newer.tags().sync([queues.id, testing.id])

  ;(await t.get('/tags/queues')).assertOk().assertInertia((page) =>
    page
      .component('Tags/Show')
      .where('tag', { name: 'Queues', slug: 'queues' })
      .count('posts.data', 2)
      .where('posts.data.0.title', 'Newer')
      .where('posts.data.0.author', { name: 'Priya Raman' })
      .where('posts.data.0.tags', [{ name: 'Queues', slug: 'queues' }, { name: 'Testing', slug: 'testing' }])
      .where('posts.data.1.title', 'Older'),
  )
})

test('ten posts a page', async () => {
  const tag = await Tag.factory().create({ name: 'Database' })
  for (let day = 1; day <= 11; day++) await (await Post.factory().create({ published_at: daysAgo(day) })).tags().sync([tag.id])

  ;(await t.get('/tags/database')).assertInertia((page) => page.count('posts.data', 10).count('posts.links', 4))
  ;(await t.get('/tags/database?page=2')).assertInertia((page) => page.count('posts.data', 1))
})

test('a tag with no published posts has an empty list; an unknown tag is a 404', async () => {
  await Tag.factory().create({ name: 'Live' })

  ;(await t.get('/tags/live')).assertOk().assertInertia((page) => page.count('posts.data', 0))
  ;(await t.get('/tags/nope')).assertNotFound()
})
