import { Storage as StorageFacade } from '@orieljs/framework'
import { FakeFile, RefreshDatabase } from '@orieljs/framework/testing'
import { afterEach, expect, test, vi } from 'vitest'
import { Storage } from '../../app/Facades/Storage'
import { Post } from '../../app/Models/Post'
import { Tag } from '../../app/Models/Tag'
import { User } from '../../app/Models/User'
import { TestCase } from '../TestCase'

const t = TestCase.boot({ uses: [RefreshDatabase] })

afterEach(() => {
  vi.useRealTimers()
})

const post = (overrides: Record<string, unknown> = {}) => ({
  title: 'Queues without the fuss',
  excerpt: 'One class, one line, and the worker does the rest.',
  body: '## How it works\n\nA job goes on the queue.',
  action: 'draft',
  ...overrides,
})

test('guests are sent to log in, and unverified users to verify their email', async () => {
  ;(await t.get('/posts/create')).assertRedirect('/login')
  ;(await t.post('/posts', post())).assertRedirect('/login')
  ;(await t.actingAs(await User.factory().unverified().create()).get('/posts/create')).assertRedirect('/verify-email')
})

test('the editor offers every tag, by name', async () => {
  await Tag.factory().create({ name: 'Testing' })
  await Tag.factory().create({ name: 'Database' })

  ;(await t.actingAs(await User.factory().create()).get('/posts/create')).assertOk().assertInertia((page) =>
    page.component('Posts/Create').count('tags', 2).where('tags.0.name', 'Database').where('tags.1.name', 'Testing'),
  )
})

test('Save draft stores a post with no date, its tags and its cover, written by whoever is logged in', async () => {
  const disk = StorageFacade.fake('public')
  const [author, someoneElse] = [await User.factory().create(), await User.factory().create()]
  const [queues, testing] = [await Tag.factory().create({ name: 'Queues' }), await Tag.factory().create({ name: 'Testing' })]

  const response = await t.actingAs(author).post('/posts', post({ tags: [queues.id, testing.id], cover: FakeFile.image('cover.jpg', 1200, 600), user_id: someoneElse.id }))

  response.assertRedirect('/dashboard').assertSessionHas('status', 'Draft saved.')
  const saved = (await Post.query().with('tags').first())!
  expect(saved.user_id).toBe(author.id)
  expect(saved.slug).toBe('queues-without-the-fuss')
  expect(saved.status).toBe('draft')
  expect(saved.announced_at).toBeNull()
  expect(saved.getRelation('tags').pluck('name').all()).toEqual(['Queues', 'Testing'])
  expect(saved.cover_path).toMatch(/^covers\/\w{40}\.jpg$/)
  await disk.assertExists(saved.cover_path!)
})

test('Publish now publishes at once, for posts:announce to tell the author', async () => {
  const at = new Date('2026-10-10T12:00:00Z')
  vi.useFakeTimers({ now: at, toFake: ['Date'] })
  const author = await User.factory().create()

  ;(await t.actingAs(author).post('/posts', post({ action: 'publish' }))).assertRedirect('/dashboard').assertSessionHas('status', 'Post published.')

  const saved = (await Post.query().first())!
  expect(saved.published_at).toEqual(at)
  expect(saved.status).toBe('published')
  expect(saved.announced_at).toBeNull()
})

test('Schedule for… stores the chosen time; it has to be in the future', async () => {
  const author = await User.factory().create()
  const at = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
  at.setMilliseconds(0)

  ;(await t.actingAs(author).post('/posts', post({ action: 'schedule' }))).assertSessionHasErrors({ publish_at: 'Choose when the post goes live.' })
  ;(await t.actingAs(author).post('/posts', post({ action: 'schedule', publish_at: new Date(Date.now() - 60_000).toISOString() }))).assertSessionHasErrors({
    publish_at: 'Choose a time in the future.',
  })
  expect(await Post.query().count()).toBe(0)

  ;(await t.actingAs(author).post('/posts', post({ action: 'schedule', publish_at: at.toISOString() }))).assertRedirect('/dashboard').assertSessionHas('status', 'Post scheduled.')
  const saved = (await Post.query().first())!
  expect(saved.published_at).toEqual(at)
  expect(saved.status).toBe('scheduled')
})

test('the fields a browser sends empty (no date, no cover, no tags) are read as left out', async () => {
  const author = await User.factory().create()

  ;(await t.actingAs(author).post('/posts', post({ action: 'publish', publish_at: '', cover: '', tags: '' }))).assertSessionHasNoErrors().assertRedirect('/dashboard')
  ;(await t.actingAs(author).post('/posts', post({ action: 'schedule', publish_at: '' }))).assertSessionHasErrors({ publish_at: 'Choose when the post goes live.' })

  const saved = (await Post.query().with('tags').first())!
  expect([saved.status, saved.cover_path, saved.getRelation('tags').count()]).toEqual(['published', null, 0])
})

test('a post needs a title, an excerpt, a body and a known action', async () => {
  const author = await User.factory().create()

  ;(await t.actingAs(author).post('/posts', { action: 'shout' })).assertSessionHasErrors(['title', 'excerpt', 'body', 'action'])
  ;(await t.actingAs(author).post('/posts', post({ title: 'x'.repeat(256), tags: [999] }))).assertSessionHasErrors(['title', 'tags.0'])
  expect(await Post.query().count()).toBe(0)
})

test('a cover must be a real JPEG, PNG or WebP of at least 800 × 400 pixels and at most 2 MB', async () => {
  const disk = StorageFacade.fake('public')
  const author = await User.factory().create()
  const rejected = [
    FakeFile.image('small.jpg', 799, 400),
    FakeFile.image('cover.gif', 1200, 600),
    FakeFile.create('cover.svg', 1),
    FakeFile.create('cover.png', 10, 'text/plain'),
    FakeFile.create('cover.jpg', 2049),
  ]

  for (const cover of rejected) (await t.actingAs(author).post('/posts', post({ cover }))).assertSessionHasErrors('cover')
  expect(await Post.query().count()).toBe(0)
  await disk.assertDirectoryEmpty('/')

  ;(await t.actingAs(author).post('/posts', post({ cover: FakeFile.image('wide.webp', 800, 400) }))).assertSessionHasNoErrors()
})

test('only the author, or an admin, may open the editor for a post, change it or delete it', async () => {
  const author = await User.factory().create()
  const target = await Post.factory().for(author, 'author').create({ title: 'Mine' })
  const reader = await User.factory().create()

  ;(await t.actingAs(reader).get(`/posts/${target.id}/edit`)).assertForbidden()
  ;(await t.actingAs(reader).post(`/posts/${target.id}`, post({ _method: 'put', title: 'Taken over' }))).assertForbidden()
  ;(await t.actingAs(reader).delete(`/posts/${target.id}`)).assertForbidden()
  expect((await target.fresh())!.title).toBe('Mine')

  ;(await t.actingAs(await User.factory().admin().create()).get(`/posts/${target.id}/edit`)).assertOk()
  ;(await t.actingAs(author).get('/posts/999/edit')).assertNotFound()
})

test("an admin who saves someone else's post goes back to the admin's posts, where the message shows", async () => {
  const target = await Post.factory().for(await User.factory().create(), 'author').create({ title: 'Theirs' })

  ;(await t.actingAs(await User.factory().admin().create()).post(`/posts/${target.id}`, post({ _method: 'put', title: 'Theirs', action: 'publish' })))
    .assertRedirect('/admin/posts')
    .assertSessionHas('status', 'Saved “Theirs”.')
  ;(await t.get('/admin/posts')).assertOk().assertSee('role="status">Saved “Theirs”.</p>', false)
})

test('the editor opens with the post as it is', async () => {
  const author = await User.factory().create()
  const tag = await Tag.factory().create({ name: 'Live' })
  const at = new Date(Date.now() + 60 * 60 * 1000)
  at.setMilliseconds(0)
  const target = await Post.factory().for(author, 'author').scheduled(at).create({ title: 'Soon', cover_path: 'covers/soon.png' })
  await target.tags().sync([tag.id])

  ;(await t.actingAs(author).get(`/posts/${target.id}/edit`)).assertOk().assertInertia((page) =>
    page
      .component('Posts/Edit')
      .where('post.id', target.id)
      .where('post.title', 'Soon')
      .where('post.status', 'scheduled')
      .where('post.published_at', at.toISOString())
      .where('post.cover_url', Storage.disk('public').url('covers/soon.png'))
      .where('post.tags', [tag.id])
      .where('tags', [{ id: tag.id, name: 'Live' }]),
  )
})

test('an update is a POST with _method put: it saves the fields and tags, and keeps the slug and the cover', async () => {
  const author = await User.factory().create()
  const [one, two] = [await Tag.factory().create({ name: 'One' }), await Tag.factory().create({ name: 'Two' })]
  const target = await Post.factory().for(author, 'author').draft().create({ title: 'First title', cover_path: 'covers/kept.png' })
  await target.tags().sync([one.id])

  ;(await t.actingAs(author).post(`/posts/${target.id}`, post({ _method: 'put', title: 'Second title', tags: [two.id] }))).assertRedirect('/dashboard').assertSessionHas('status', 'Draft saved.')

  const saved = (await Post.query().with('tags').find(target.id))!
  expect(saved.title).toBe('Second title')
  expect(saved.slug).toBe('first-title')
  expect(saved.cover_path).toBe('covers/kept.png')
  expect(saved.getRelation('tags').pluck('name').all()).toEqual(['Two'])
})

test('a new cover replaces the old one, whose file is deleted', async () => {
  const disk = StorageFacade.fake('public')
  const author = await User.factory().create()
  await disk.put('covers/old.png', 'old')
  const target = await Post.factory().for(author, 'author').create({ cover_path: 'covers/old.png' })

  ;(await t.actingAs(author).post(`/posts/${target.id}`, post({ _method: 'put', action: 'publish', cover: FakeFile.image('new.png', 1600, 800) }))).assertSessionHasNoErrors()

  const saved = (await target.fresh())!
  expect(saved.cover_path).toMatch(/^covers\/\w{40}\.png$/)
  await disk.assertExists(saved.cover_path!)
  await disk.assertMissing('covers/old.png')
})

test('saving a live post keeps its date and its announcement; unpublishing clears both', async () => {
  const author = await User.factory().create()
  const publishedAt = new Date('2026-09-01T08:00:00Z')
  const target = await Post.factory().for(author, 'author').create({ published_at: publishedAt, announced_at: publishedAt })

  ;(await t.actingAs(author).post(`/posts/${target.id}`, post({ _method: 'put', action: 'publish' }))).assertSessionHas('status', 'Changes saved.')
  let saved = (await target.fresh())!
  expect(saved.published_at).toEqual(publishedAt)
  expect(saved.announced_at).toEqual(publishedAt)

  ;(await t.actingAs(author).post(`/posts/${target.id}`, post({ _method: 'put', action: 'draft' }))).assertSessionHas('status', 'Post unpublished.')
  saved = (await target.fresh())!
  expect(saved.published_at).toBeNull()
  expect(saved.announced_at).toBeNull()
})

test('a scheduled post published now goes live at once; a live post scheduled again waits, to be announced again', async () => {
  const at = new Date('2026-10-10T12:00:00Z')
  vi.useFakeTimers({ now: at, toFake: ['Date'] })
  const author = await User.factory().create()
  const scheduled = await Post.factory().for(author, 'author').scheduled().create()
  const live = await Post.factory().for(author, 'author').create({ published_at: new Date('2026-10-01T08:00:00Z'), announced_at: new Date('2026-10-01T08:00:00Z') })
  const later = new Date('2026-10-20T09:30:00Z')

  ;(await t.actingAs(author).post(`/posts/${scheduled.id}`, post({ _method: 'put', action: 'publish' }))).assertSessionHas('status', 'Post published.')
  ;(await t.actingAs(author).post(`/posts/${live.id}`, post({ _method: 'put', action: 'schedule', publish_at: later.toISOString() }))).assertSessionHas('status', 'Post scheduled.')

  expect((await scheduled.fresh())!.published_at).toEqual(at)
  expect((await scheduled.fresh())!.announced_at).toBeNull()
  expect((await live.fresh())!.published_at).toEqual(later)
  expect((await live.fresh())!.announced_at).toBeNull()
})

test('deleting a post soft-deletes it and keeps its cover, so an admin can restore it', async () => {
  const disk = StorageFacade.fake('public')
  await disk.put('covers/keep.png', 'keep')
  const author = await User.factory().create()
  const target = await Post.factory().for(author, 'author').create({ cover_path: 'covers/keep.png' })

  ;(await t.actingAs(author).delete(`/posts/${target.id}`)).assertRedirect('/dashboard').assertSessionHas('status', 'Post deleted.')

  await t.assertSoftDeleted('posts', { id: target.id })
  await disk.assertExists('covers/keep.png')
})
