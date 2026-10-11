import { DB } from '@orieljs/framework'
import { RefreshDatabase } from '@orieljs/framework/testing'
import { expect, test } from 'vitest'
import { Storage } from '../../app/Facades/Storage'
import { Comment } from '../../app/Models/Comment'
import { Post } from '../../app/Models/Post'
import { Tag } from '../../app/Models/Tag'
import { User } from '../../app/Models/User'
import { TestCase } from '../TestCase'

const t = TestCase.boot({ uses: [RefreshDatabase] })

test('a published post shows its Markdown, cover, tags and comments, oldest first', async () => {
  const author = await User.factory().create({ name: 'Tomás Lindqvist', email: 'tomas@example.com' })
  const reader = await User.factory().create({ name: 'Priya Raman' })
  const post = await Post.factory()
    .for(author, 'author')
    .create({ title: 'Model binding by slug', excerpt: 'Short.', body: '## How it works\n\nText.', cover_path: 'covers/a.png' })
  await post.tags().sync([(await Tag.factory().create({ name: 'Routing' })).id])
  const first = await Comment.factory().for(post).for(reader, 'author').create({ body: 'First!', created_at: new Date(Date.now() - 60_000) })
  await Comment.factory().for(post).for(author, 'author').create({ body: 'Thanks.' })
  const hidden = await Comment.factory().for(post).for(reader, 'author').create({ body: 'Hidden by a moderator.' })
  await hidden.delete()

  ;(await t.get('/posts/model-binding-by-slug')).assertOk().assertInertia((page) =>
    page
      .component('Posts/Show')
      .where('post.id', post.id)
      .where('post.title', 'Model binding by slug')
      .where('post.excerpt', 'Short.')
      .where('post.body', '## How it works\n\nText.')
      .where('post.cover_url', Storage.disk('public').url('covers/a.png'))
      .where('post.status', 'published')
      .where('post.author', { name: 'Tomás Lindqvist' })
      .where('post.tags', [{ name: 'Routing', slug: 'routing' }])
      .count('comments', 2)
      .where('comments.0.id', first.id)
      .where('comments.0.body', 'First!')
      .where('comments.0.author', { name: 'Priya Raman' })
      .where('comments.0.can', { delete: false })
      .where('comments.1.body', 'Thanks.')
      .where('can', { update: false }),
  )
})

test("a reader may delete their own comment; the post's author may delete any and edit the post", async () => {
  const [author, reader] = [await User.factory().create(), await User.factory().create()]
  const post = await Post.factory().for(author, 'author').create({ title: 'Hello' })
  await Comment.factory().for(post).for(reader, 'author').create()

  ;(await t.actingAs(reader).get('/posts/hello')).assertInertia((page) => page.where('comments.0.can.delete', true).where('can.update', false))
  ;(await t.actingAs(author).get('/posts/hello')).assertInertia((page) => page.where('comments.0.can.delete', true).where('can.update', true))
})

test("checking who may delete each comment doesn't query the post again per comment", async () => {
  const [author, reader] = [await User.factory().create(), await User.factory().create()]
  const post = await Post.factory().for(author, 'author').create({ title: 'Hello' })
  const queries = async () => {
    DB.flushQueryLog()
    ;(await t.actingAs(reader).get('/posts/hello')).assertOk()
    return DB.getQueryLog().length
  }
  await Comment.factory().for(post).create()
  DB.enableQueryLog()
  const withOne = await queries()
  await Comment.factory().count(4).for(post).create()
  const withFive = await queries()
  DB.disableQueryLog()

  expect(withFive).toBe(withOne)
})

test('drafts and scheduled posts are 404 for everyone but their author and admins', async () => {
  const author = await User.factory().create()
  await Post.factory().draft().for(author, 'author').create({ title: 'A draft' })
  await Post.factory().scheduled().for(author, 'author').create({ title: 'Coming soon' })

  const [reader, admin] = [await User.factory().create(), await User.factory().admin().create()]
  const slugs = ['a-draft', 'coming-soon']

  // A guest first: actingAs() lasts for the rest of the test.
  for (const slug of slugs) (await t.get(`/posts/${slug}`)).assertNotFound()
  for (const slug of slugs) (await t.actingAs(reader).get(`/posts/${slug}`)).assertNotFound()
  for (const slug of slugs) (await t.actingAs(author).get(`/posts/${slug}`)).assertOk()
  for (const slug of slugs) (await t.actingAs(admin).get(`/posts/${slug}`)).assertOk()
  ;(await t.actingAs(author).get('/posts/coming-soon')).assertInertia((page) => page.where('post.status', 'scheduled').where('can.update', true))
})

test('a deleted post, or a slug that matches nothing, is a 404', async () => {
  const post = await Post.factory().create({ title: 'Gone' })
  await post.delete()

  ;(await t.get('/posts/gone')).assertNotFound()
  ;(await t.get('/posts/never-written')).assertNotFound()
})
