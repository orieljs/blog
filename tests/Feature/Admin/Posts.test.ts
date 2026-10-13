import { Live } from '@orieljs/framework'
import { RefreshDatabase } from '@orieljs/framework/testing'
import { expect, test } from 'vitest'
import Posts from '../../../app/Live/Admin/Posts'
import { Post } from '../../../app/Models/Post'
import { User } from '../../../app/Models/User'
import { TestCase } from '../../TestCase'

const t = TestCase.boot({ uses: [RefreshDatabase] })

/** Signs in an admin for Live.test() and HTTP requests alike. */
async function signInAdmin(): Promise<User> {
  const admin = await User.factory().admin().create({ name: 'Ada Admin' })
  t.actingAs(admin)
  return admin
}

test('guests are sent to the login page and other users get 403', async () => {
  ;(await t.get('/admin/posts')).assertRedirect('/login')

  ;(await t.actingAs(await User.factory().create()).get('/admin/posts')).assertForbidden()
})

test('an admin sees the posts page in the admin layout, its nav link marked current', async () => {
  await signInAdmin()

  ;(await t.get('/admin/posts'))
    .assertOk()
    .assertSee('<title>Posts – Admin – ', false)
    .assertSee('<h1 class="text-heading font-semibold">Posts</h1>', false)
    .assertSee('<a class="nav-link" href="/admin/posts" aria-current="page" o:navigate>Posts</a>', false)
    .assertSee('<a class="nav-link" href="/admin" o:navigate>Overview</a>', false)
    .assertSee('<p class="status" role="status" o:announce></p>', false)
})

test('lists every post that is not deleted, saying where each one is', async () => {
  await signInAdmin()
  const author = await User.factory().create({ name: 'Mira Okafor' })
  await Post.factory().for(author, 'author').create({ title: 'Live one', published_at: new Date('2026-10-08T10:00:00Z') })
  await Post.factory().for(author, 'author').scheduled(new Date('2099-01-02T03:04:00Z')).create({ title: 'Coming soon' })
  await Post.factory().for(author, 'author').draft().create({ title: 'Half written' })
  await (await Post.factory().create({ title: 'Gone' })).delete()

  ;(await Live.test(Posts))
    .assertSee('Live one', 'Coming soon', 'Half written', 'Draft by Mira Okafor.')
    .assertSeeText('Published 8 October 2026 at 10:00 UTC by Mira Okafor.')
    .assertSeeHtml('<time datetime="2026-10-08T10:00:00.000Z">')
    .assertSeeText('Scheduled for 2 January 2099 at 03:04 UTC by Mira Okafor.')
    .assertSeeHtml('<time datetime="2099-01-02T03:04:00.000Z">')
    .assertDontSee('Gone')
})

test('the search matches titles, ignoring case, and starts again on page 1', async () => {
  await signInAdmin()
  await Post.factory().create({ title: 'Queues in practice' })
  await Post.factory().create({ title: 'Routing by example' })

  const posts = await Live.test(Posts)
  await posts.set('page', 2)
  ;(await posts.set('search', 'QUEUE')).assertSet('page', 1).assertSee('Queues in practice').assertDontSee('Routing by example')

  ;(await posts.set('search', 'nothing like it')).assertSee('No posts match “nothing like it”. Try another word, or clear the search.')
})

test('the status filter shows published, scheduled, draft or deleted posts', async () => {
  await signInAdmin()
  await Post.factory().create({ title: 'Live one' })
  await Post.factory().scheduled().create({ title: 'Coming soon' })
  await Post.factory().draft().create({ title: 'Half written' })
  await (await Post.factory().create({ title: 'Gone' })).delete()

  const posts = await Live.test(Posts)
  ;(await posts.set('filter', 'published')).assertSee('Live one').assertDontSee('Coming soon', 'Half written', 'Gone')
  ;(await posts.set('filter', 'scheduled')).assertSee('Coming soon').assertDontSee('Live one', 'Half written', 'Gone')
  ;(await posts.set('filter', 'drafts')).assertSee('Half written').assertDontSee('Live one', 'Coming soon', 'Gone')
  ;(await posts.set('filter', 'deleted')).assertSee('Gone', 'Deleted').assertDontSee('Live one', 'Coming soon', 'Half written')
})

test('the scheduled list shows what goes live next first', async () => {
  await signInAdmin()
  await Post.factory().scheduled(new Date('2099-03-01T00:00:00Z')).create({ title: 'Later' })
  await Post.factory().scheduled(new Date('2099-02-01T00:00:00Z')).create({ title: 'Sooner' })

  const html = (await (await Live.test(Posts)).set('filter', 'scheduled')).html()
  expect(html.indexOf('Sooner')).toBeLessThan(html.indexOf('Later'))
})

test('ten posts a page, newest first, with Live pagination', async () => {
  await signInAdmin()
  for (let day = 1; day <= 12; day++) {
    await Post.factory().create({ title: `Post from day ${day}`, published_at: new Date(Date.UTC(2026, 8, day, 12)) })
  }

  const posts = await Live.test(Posts)
  posts.assertSee('Post from day 12', 'Post from day 3', 'Go to page 2').assertDontSee('Post from day 2')
  expect(posts.html().indexOf('Post from day 12')).toBeLessThan(posts.html().indexOf('Post from day 11'))

  ;(await posts.call('nextPage')).assertSet('page', 2).assertSee('Post from day 2', 'Post from day 1').assertDontSee('Post from day 3')
})

test('deleting the only post on the last page moves back to the page before, which has posts', async () => {
  await signInAdmin()
  for (let day = 2; day <= 11; day++) {
    await Post.factory().create({ title: `Post from day ${day}`, published_at: new Date(Date.UTC(2026, 8, day, 12)) })
  }
  const oldest = await Post.factory().create({ title: 'The oldest post', published_at: new Date(Date.UTC(2026, 8, 1, 12)) })

  const posts = await Live.test(Posts)
  ;(await posts.call('nextPage')).assertSet('page', 2).assertSee('The oldest post').assertDontSee('Post from day 2')

  ;(await posts.call('delete', oldest.id))
    .assertSet('page', 1)
    .assertSee('Post from day 11', 'Post from day 2')
    .assertDontSee('No posts yet.')
})

test('without posts each list says what to do next', async () => {
  await signInAdmin()

  const posts = await Live.test(Posts)
  posts.assertSee('No posts yet. Authors write them from their dashboard.')
  ;(await posts.set('filter', 'published')).assertSee('Nothing is published yet. Authors publish posts from the editor.')
  ;(await posts.set('filter', 'scheduled')).assertSee('Nothing is scheduled. Authors schedule posts from the editor.')
  ;(await posts.set('filter', 'drafts')).assertSee('No drafts. Unpublish a post to turn it back into a draft.')
  ;(await posts.set('filter', 'deleted')).assertSee('Nothing has been deleted. A post you delete waits here until you restore it.')
})

test('Unpublish takes a live or scheduled post back to draft, clearing its announcement', async () => {
  await signInAdmin()
  const live = await Post.factory().create({ title: 'Live one' })
  const scheduled = await Post.factory().scheduled().create({ title: 'Coming soon' })
  const draft = await Post.factory().draft().create({ title: 'Half written' })

  const posts = await Live.test(Posts)
  posts.assertSeeHtml(`o:click="unpublish(${live.id})"`, `o:click="unpublish(${scheduled.id})"`).assertDontSee(`unpublish(${draft.id})`)

  ;(await posts.call('unpublish', live.id)).assertSeeText('“Live one” is a draft again.').assertSee('“Live one” is a draft again.')
  await live.refresh()
  expect(live.published_at).toBeNull()
  expect(live.announced_at).toBeNull()

  await posts.call('unpublish', scheduled.id)
  expect((await scheduled.fresh())!.status).toBe('draft')
})

test('Delete soft-deletes a post; Restore brings it back from the deleted list', async () => {
  await signInAdmin()
  const post = await Post.factory().create({ title: 'Live one' })

  const posts = await Live.test(Posts)
  ;(await posts.call('delete', post.id)).assertSeeText('“Live one” was deleted. Restore it from the deleted posts.').assertSee('No posts yet.')
  await t.assertSoftDeleted('posts', { id: post.id })

  ;(await posts.set('filter', 'deleted')).assertSeeHtml(`o:click="restore(${post.id})"`).assertDontSee(`delete(${post.id})`, `unpublish(${post.id})`)
  ;(await posts.call('restore', post.id)).assertSeeText('“Live one” was restored.').assertSee('Nothing has been deleted.')
  await t.assertNotSoftDeleted('posts', { id: post.id })
  expect(await Post.published().count()).toBe(1)
})

test('each action button names the post it acts on for screen readers', async () => {
  await signInAdmin()
  await Post.factory().create({ title: 'Live one' })

  ;(await Live.test(Posts))
    .assertSeeHtml('Unpublish<span class="sr-only"> “Live one”</span></button>')
    .assertSeeHtml('Delete<span class="sr-only"> “Live one”</span></button>')
})

test('acting on a post that is gone answers 404', async () => {
  await signInAdmin()
  const post = await Post.factory().create()
  const posts = await Live.test(Posts)
  await post.forceDelete()

  await expect(posts.call('delete', post.id)).rejects.toMatchObject({ status: 404 })
})

test('Delete asks first, naming the post; Unpublish and Restore don’t', async () => {
  await signInAdmin()
  const post = await Post.factory().create({ title: 'Live one' })

  const posts = await Live.test(Posts)
  posts.assertSeeHtml(`o:click="delete(${post.id})" o:confirm="Delete “Live one”? You can restore it from the deleted posts."`)
  posts.assertSeeHtml(`o:click="unpublish(${post.id})">`)
  ;(await (await posts.call('delete', post.id)).set('filter', 'deleted')).assertSeeHtml(`o:click="restore(${post.id})">`)
})

test('the editor’s flashed status shows once, on the page it lands on', async () => {
  await signInAdmin()
  await Post.factory().create({ title: 'Live one' })

  t.withSession({ status: 'Saved “Live one”.' })
  const posts = await Live.test(Posts)
  posts.assertSeeText('Saved “Live one”.')
  ;(await posts.set('search', 'live')).assertDontSeeText('Saved “Live one”.')
})
