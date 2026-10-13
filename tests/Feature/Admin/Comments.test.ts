import { Live } from '@orieljs/framework'
import { RefreshDatabase } from '@orieljs/framework/testing'
import { expect, test } from 'vitest'
import Comments from '../../../app/Live/Admin/Comments'
import { Comment } from '../../../app/Models/Comment'
import { Post } from '../../../app/Models/Post'
import { User } from '../../../app/Models/User'
import { TestCase } from '../../TestCase'

const t = TestCase.boot({ uses: [RefreshDatabase] })

async function signInAdmin(): Promise<User> {
  const admin = await User.factory().admin().create({ name: 'Ada Admin' })
  t.actingAs(admin)
  return admin
}

/** A comment by Mira Okafor on "Routes that read well". */
async function miraComments(body = 'Lovely post.'): Promise<Comment> {
  const mira = await User.factory().create({ name: 'Mira Okafor' })
  const post = await Post.factory().create({ title: 'Routes that read well' })
  return Comment.factory().for(post).for(mira, 'author').create({ body })
}

test('guests are sent to the login page and other users get 403', async () => {
  ;(await t.get('/admin/comments')).assertRedirect('/login')

  ;(await t.actingAs(await User.factory().create()).get('/admin/comments')).assertForbidden()
})

test('an admin sees the comments page with its nav link marked current', async () => {
  await signInAdmin()

  ;(await t.get('/admin/comments'))
    .assertOk()
    .assertSee('<title>Comments – Admin – ', false)
    .assertSee('<a class="nav-link" href="/admin/comments" aria-current="page" o:navigate>Comments</a>', false)
})

test('lists visible comments, newest first, with who wrote them and on which post', async () => {
  await signInAdmin()
  const older = await miraComments('First!')
  older.created_at = new Date('2026-10-01T09:00:00Z')
  await older.save()
  await miraComments('Second thoughts.')
  await (await miraComments('Spam, spam, spam')).delete()

  const comments = await Live.test(Comments)
  comments.assertSee('Mira Okafor', 'on “Routes that read well”', 'First!', 'Second thoughts.').assertDontSee('Spam, spam, spam')
  expect(comments.html().indexOf('Second thoughts.')).toBeLessThan(comments.html().indexOf('First!'))
})

test('Hide comment soft-deletes it; it waits under Hidden, where Restore brings it back', async () => {
  await signInAdmin()
  const comment = await miraComments()

  const comments = await Live.test(Comments)
  comments.assertSeeHtml(`o:click="hide(${comment.id})"`, 'Hide comment<span class="sr-only"> by Mira Okafor on “Routes that read well”</span></button>')

  ;(await comments.call('hide', comment.id)).assertSeeText('Hid the comment by Mira Okafor on “Routes that read well”.').assertSee('No comments yet.')
  await t.assertSoftDeleted('comments', { id: comment.id })

  ;(await comments.set('filter', 'hidden')).assertSee('Lovely post.').assertSeeHtml(`o:click="restore(${comment.id})"`).assertDontSee(`hide(${comment.id})`)
  ;(await comments.call('restore', comment.id)).assertSeeText('Restored the comment by Mira Okafor on “Routes that read well”.').assertSee('No hidden comments.')
  await t.assertNotSoftDeleted('comments', { id: comment.id })
})

test('hiding two comments by one writer in a row gives two different messages, each naming its post', async () => {
  await signInAdmin()
  const mira = await User.factory().create({ name: 'Mira Okafor' })
  const routes = await Post.factory().create({ title: 'Routes that read well' })
  const queues = await Post.factory().create({ title: 'Queues without tears' })
  const first = await Comment.factory().for(routes).for(mira, 'author').create()
  const second = await Comment.factory().for(queues).for(mira, 'author').create()

  const comments = await Live.test(Comments)
  ;(await comments.call('hide', first.id)).assertSeeText('Hid the comment by Mira Okafor on “Routes that read well”.')
  ;(await comments.call('hide', second.id))
    .assertSeeText('Hid the comment by Mira Okafor on “Queues without tears”.')
    .assertSee('Hid the comment by Mira Okafor on “Queues without tears”.')
})

test('a comment on a deleted post is still listed under its post title', async () => {
  await signInAdmin()
  const comment = await miraComments()
  await (await Post.findOrFail(comment.post_id)).delete()

  ;(await Live.test(Comments)).assertSee('Lovely post.', 'on “Routes that read well”')
})

test('hiding the only comment on the last page moves back to the page before, which has comments', async () => {
  await signInAdmin()
  const oldest = await miraComments('The oldest comment')
  oldest.created_at = new Date('2026-10-01T09:00:00Z')
  await oldest.save()
  for (let n = 1; n <= 10; n++) await miraComments(`Comment ${n}`)

  const comments = await Live.test(Comments)
  ;(await comments.call('nextPage')).assertSet('page', 2).assertSee('The oldest comment').assertDontSee('Comment 10')

  ;(await comments.call('hide', oldest.id))
    .assertSet('page', 1)
    .assertSee('Comment 1', 'Comment 10')
    .assertDontSee('No comments yet.')
})

test('changing the filter starts again on page 1', async () => {
  await signInAdmin()
  for (let n = 1; n <= 11; n++) await miraComments(`Comment ${n}`)

  const comments = await Live.test(Comments)
  ;(await comments.call('nextPage')).assertSet('page', 2)
  ;(await comments.set('filter', 'hidden')).assertSet('page', 1)
})

test('a status lasts one response: the same message comes back on the next hide, and a filter change clears it', async () => {
  await signInAdmin()
  const mira = await User.factory().create({ name: 'Mira Okafor' })
  const post = await Post.factory().create({ title: 'Routes that read well' })
  const first = await Comment.factory().for(post).for(mira, 'author').create()
  const second = await Comment.factory().for(post).for(mira, 'author').create()
  const message = 'Hid the comment by Mira Okafor on “Routes that read well”.'

  const comments = await Live.test(Comments)
  ;(await comments.call('hide', first.id)).assertSeeText(message)
  ;(await comments.call('hide', second.id)).assertSeeText(message)
  ;(await comments.set('filter', 'hidden')).assertDontSeeText(message)
})

test('the status region announces a repeated message again', async () => {
  await signInAdmin()

  ;(await Live.test(Comments)).assertSeeHtml('<p class="status" role="status" o:announce>')
})

test('Hide comment asks first', async () => {
  await signInAdmin()
  const comment = await miraComments()

  ;(await Live.test(Comments)).assertSeeHtml(`o:click="hide(${comment.id})" o:confirm="Hide this comment?"`)
})
