import { Storage as StorageFacade } from '@orieljs/framework'
import { RefreshDatabase } from '@orieljs/framework/testing'
import { afterEach, expect, test, vi } from 'vitest'
import { Storage } from '../../../app/Facades/Storage'
import { Post } from '../../../app/Models/Post'
import { Tag } from '../../../app/Models/Tag'
import { User } from '../../../app/Models/User'
import { TestCase } from '../../TestCase'

const t = TestCase.boot({ uses: [RefreshDatabase] })

afterEach(() => {
  vi.useRealTimers()
})

test('a new post gets a unique slug from its title', async () => {
  const first = await Post.factory().create({ title: 'Hello, Oriel World!' })
  const second = await Post.factory().create({ title: 'Hello, Oriel World!' })
  await second.delete()
  const third = await Post.factory().create({ title: 'Hello, Oriel World!' })

  expect([first.slug, second.slug, third.slug]).toEqual(['hello-oriel-world', 'hello-oriel-world-2', 'hello-oriel-world-3'])
})

test("a title whose slug is taken by a route gets a suffix, so /posts/create stays the editor", async () => {
  const post = await Post.factory().create({ title: 'Create' })

  expect(post.slug).toBe('create-2')
  ;(await t.get('/posts/create-2')).assertOk()
})

test('a slug given on create is kept', async () => {
  const post = await Post.factory().create({ title: 'Anything', slug: 'my-own-slug' })

  expect(post.slug).toBe('my-own-slug')
})

test('published() holds live posts only; drafts() and scheduled() the others', async () => {
  const live = await Post.factory().create()
  const draft = await Post.factory().draft().create()
  const scheduled = await Post.factory().scheduled().create()

  expect((await Post.published().get()).pluck('id').all()).toEqual([live.id])
  expect((await Post.drafts().get()).pluck('id').all()).toEqual([draft.id])
  expect((await Post.scheduled().get()).pluck('id').all()).toEqual([scheduled.id])
  expect([live.status, draft.status, scheduled.status]).toEqual(['published', 'draft', 'scheduled'])
})

test('a scheduled post is live once its time comes, with no job', async () => {
  const at = new Date(Date.now() + 60 * 60 * 1000)
  const post = await Post.factory().scheduled(at).create()
  expect(await Post.published().count()).toBe(0)

  vi.useFakeTimers({ now: at.getTime() + 1000, toFake: ['Date'] })

  expect((await Post.published().get()).pluck('id').all()).toEqual([post.id])
  expect((await post.fresh())!.status).toBe('published')
})

test('soft-deleted posts are hidden and can be restored', async () => {
  const post = await Post.factory().create()
  await post.delete()

  expect(await Post.published().count()).toBe(0)
  await t.assertSoftDeleted('posts', { id: post.id })

  await (await Post.withTrashed().find(post.id))!.restore()
  expect(await Post.published().count()).toBe(1)
})

test('a post belongs to its author and syncs its tags', async () => {
  const author = await User.factory().create()
  const post = await Post.factory().for(author, 'author').create()
  const [laravel, typescript] = [await Tag.factory().create({ name: 'Laravel' }), await Tag.factory().create({ name: 'TypeScript' })]

  await post.tags().sync([laravel!.id, typescript!.id])
  await post.load('author', 'tags')

  expect(post.toJSON()).toMatchObject({ author: { id: author.id }, tags: [{ slug: 'laravel' }, { slug: 'typescript' }] })
  expect(await author.posts().count()).toBe(1)
})

test('the cover URL is on the public disk; no cover is null', async () => {
  const post = await Post.factory().create({ cover_path: 'covers/dusk.png' })
  const bare = await Post.factory().create()

  expect(post.cover_url).toBe(Storage.disk('public').url('covers/dusk.png'))
  expect(post.toJSON()).toMatchObject({ cover_url: post.cover_url, status: 'published' })
  expect(bare.cover_url).toBeNull()
})

test('replacing the cover deletes the old file; a soft delete keeps it, a force delete removes it', async () => {
  StorageFacade.fake('public')
  const disk = Storage.disk('public')
  const [first, second] = ['covers/first.png', 'covers/second.png']
  await disk.put(first, 'first')
  await disk.put(second, 'second')
  const post = await Post.factory().create({ cover_path: first })

  await post.update({ cover_path: second })
  expect(await disk.exists(first)).toBe(false)
  expect(await disk.exists(second)).toBe(true)

  await post.delete()
  expect(await disk.exists(second)).toBe(true)

  await post.forceDelete()
  expect(await disk.exists(second)).toBe(false)
})
