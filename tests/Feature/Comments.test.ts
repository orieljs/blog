import { Notification, Queue, SendQueuedNotifications } from '@orieljs/framework'
import { RefreshDatabase } from '@orieljs/framework/testing'
import { expect, test } from 'vitest'
import { Comment } from '../../app/Models/Comment'
import { Post } from '../../app/Models/Post'
import { User } from '../../app/Models/User'
import { NewComment } from '../../app/Notifications/NewComment'
import { TestCase } from '../TestCase'

const t = TestCase.boot({ uses: [RefreshDatabase] })

async function postBy(author: User, overrides: Record<string, unknown> = {}) {
  return Post.factory().for(author, 'author').create({ title: 'Hello, queues', ...overrides })
}

test('a verified reader comments; the post’s author is sent NewComment by mail and to the database', async () => {
  const notifications = Notification.fake()
  const [author, reader] = [await User.factory().create(), await User.factory().create({ name: 'Priya Raman' })]
  const post = await postBy(author)

  const response = await t.actingAs(reader).from('/posts/hello-queues').post('/posts/hello-queues/comments', { body: 'Nice one.\nThanks!' })

  response.assertRedirect('/posts/hello-queues').assertSessionHasNoErrors().assertSessionHas('status', 'Comment posted.')
  const comment = (await Comment.query().first())!
  expect([comment.post_id, comment.user_id, comment.body]).toEqual([post.id, reader.id, 'Nice one.\nThanks!'])
  notifications.assertSentTo(author, NewComment, (notification: NewComment, channels: string[]) => {
    expect(channels).toEqual(['mail', 'database'])
    expect(notification.toArray(author)).toEqual({ message: 'Priya Raman commented on “Hello, queues”', url: `/posts/hello-queues#comment-${comment.id}` })
    return notification.comment.id === comment.id
  })
  notifications.assertNotSentTo(reader, NewComment)
})

test('NewComment is queued, and the worker stores what the bell shows', async () => {
  const [author, reader] = [await User.factory().create(), await User.factory().create({ name: 'Priya Raman' })]
  await postBy(author)

  // The test queue is "sync": the job is serialized and run at once, as a worker would.
  ;(await t.actingAs(reader).post('/posts/hello-queues/comments', { body: 'Nice one.' })).assertSessionHasNoErrors()

  const comment = (await Comment.query().first())!
  const stored = await author.unreadNotifications().get()
  expect(stored.count()).toBe(1)
  expect(stored.first()!.data).toEqual({ message: 'Priya Raman commented on “Hello, queues”', url: `/posts/hello-queues#comment-${comment.id}` })

  const queue = Queue.fake()
  ;(await t.actingAs(reader).post('/posts/hello-queues/comments', { body: 'Again.' })).assertSessionHasNoErrors()
  queue.assertPushed(SendQueuedNotifications, (job: SendQueuedNotifications) => job.notification instanceof NewComment)
})

test('the mail names the post and links to the comment', async () => {
  const [author, reader] = [await User.factory().create(), await User.factory().create({ name: 'Priya Raman' })]
  const post = await postBy(author)
  const comment = await Comment.factory().for(post).for(reader, 'author').create({ body: 'Nice one.' })
  comment.setRelation('post', post).setRelation('author', reader)

  const mail = new NewComment(comment).toMail(author)

  expect(mail.subjectLine).toBe('New comment on “Hello, queues”')
  expect(mail.introLines).toEqual(['Priya Raman commented on “Hello, queues”:', 'Nice one.'])
  expect(mail.actionData?.text).toBe('Read the comment')
  expect(mail.actionData?.url).toMatch(new RegExp(`^https?://[^/]+/posts/hello-queues#comment-${comment.id}$`))
})

test('authors are not notified about their own comments', async () => {
  const notifications = Notification.fake()
  const author = await User.factory().create()
  await postBy(author)

  ;(await t.actingAs(author).post('/posts/hello-queues/comments', { body: 'A note from me.' })).assertSessionHasNoErrors()

  expect(await Comment.query().count()).toBe(1)
  notifications.assertNothingSent()
})

test('commenting needs a verified account and a body of at most 2000 characters', async () => {
  const author = await User.factory().create()
  await postBy(author)

  ;(await t.post('/posts/hello-queues/comments', { body: 'Hi' })).assertRedirect('/login')
  ;(await t.actingAs(await User.factory().unverified().create()).post('/posts/hello-queues/comments', { body: 'Hi' })).assertRedirect('/verify-email')
  const reader = await User.factory().create()
  ;(await t.actingAs(reader).post('/posts/hello-queues/comments', { body: '' })).assertSessionHasErrors('body')
  ;(await t.actingAs(reader).post('/posts/hello-queues/comments', { body: 'x'.repeat(2001) })).assertSessionHasErrors('body')
  expect(await Comment.query().count()).toBe(0)
})

test("the writer comes from the session, never the form; drafts can't be commented on by readers", async () => {
  Notification.fake()
  const [author, reader, someoneElse] = [await User.factory().create(), await User.factory().create(), await User.factory().create()]
  await postBy(author)
  await Post.factory().draft().for(author, 'author').create({ title: 'Not yet' })

  ;(await t.actingAs(reader).post('/posts/hello-queues/comments', { body: 'Mine.', user_id: someoneElse.id })).assertSessionHasNoErrors()
  expect((await Comment.query().first())!.user_id).toBe(reader.id)

  ;(await t.actingAs(reader).post('/posts/not-yet/comments', { body: 'Early!' })).assertNotFound()
})

test("a comment may be deleted by its writer or the post's author, and it is only hidden", async () => {
  const [author, writer, other] = [await User.factory().create(), await User.factory().create(), await User.factory().create()]
  const post = await postBy(author)
  const [first, second] = [
    await Comment.factory().for(post).for(writer, 'author').create(),
    await Comment.factory().for(post).for(writer, 'author').create(),
  ]

  ;(await t.delete(`/comments/${first.id}`)).assertRedirect('/login')
  ;(await t.actingAs(other).delete(`/comments/${first.id}`)).assertForbidden()
  ;(await t.actingAs(writer).from('/posts/hello-queues').delete(`/comments/${first.id}`))
    .assertRedirect('/posts/hello-queues')
    .assertSessionHas('status', 'Comment deleted.')
  ;(await t.actingAs(writer).get('/posts/hello-queues')).assertInertia((page) => page.where('status', 'Comment deleted.').count('comments', 1))
  ;(await t.actingAs(author).delete(`/comments/${second.id}`)).assertRedirect()
  await t.assertSoftDeleted('comments', { id: first.id })
  await t.assertSoftDeleted('comments', { id: second.id })
  ;(await t.actingAs(writer).delete(`/comments/${first.id}`)).assertNotFound()
})
