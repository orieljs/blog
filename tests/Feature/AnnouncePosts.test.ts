import { Cache, CallQueuedListener, config, Event, Live, Mail, Notification, Queue, Schedule } from '@orieljs/framework'
import { RefreshDatabase, travelBack, travelTo } from '@orieljs/framework/testing'
import { afterEach, expect, test } from 'vitest'
import { PostPublished } from '../../app/Events/PostPublished'
import { SendPostLiveNotification } from '../../app/Listeners/SendPostLiveNotification'
import Posts from '../../app/Live/Admin/Posts'
import { Post } from '../../app/Models/Post'
import { User } from '../../app/Models/User'
import { PostLive } from '../../app/Notifications/PostLive'
import { TestCase } from '../TestCase'

const t = TestCase.boot({ uses: [RefreshDatabase] })

afterEach(() => {
  travelBack()
})

test('posts:announce announces each live post once, and fires PostPublished for it', async () => {
  const events = Event.fake([PostPublished])
  const post = await Post.factory().unannounced().create()

  await t.artisan('posts:announce').expectsOutput('Announced 1 post.').assertSuccessful()

  events.assertDispatchedTimes(PostPublished, 1)
  events.assertDispatched(PostPublished, (event) => event.post.id === post.id)
  expect((await post.fresh())!.announced_at).toBeInstanceOf(Date)

  await t.artisan('posts:announce').expectsOutput('No posts to announce.').assertSuccessful()
  events.assertDispatchedTimes(PostPublished, 1)
})

test('announced, scheduled, draft and deleted posts are left alone', async () => {
  const events = Event.fake([PostPublished])
  await Post.factory().create()
  await Post.factory().scheduled().create()
  await Post.factory().draft().create()
  await (await Post.factory().unannounced().create()).delete()

  await t.artisan('posts:announce').expectsOutput('No posts to announce.')

  events.assertNotDispatched(PostPublished)
})

test('a scheduled post is announced once its time has come', async () => {
  const events = Event.fake([PostPublished])
  const at = new Date(Date.now() + 10 * 60 * 1000)
  const post = await Post.factory().scheduled(at).create()

  await t.artisan('posts:announce').expectsOutput('No posts to announce.')
  travelTo(at.getTime() + 1000)
  await t.artisan('posts:announce').expectsOutput('Announced 1 post.')

  events.assertDispatched(PostPublished, (event) => event.post.id === post.id)
})

test('a post the admin unpublishes is announced again when it next goes live', async () => {
  const events = Event.fake([PostPublished])
  t.actingAs(await User.factory().admin().create())
  const post = await Post.factory().create()

  await (await Live.test(Posts)).call('unpublish', post.id)
  await post.refresh()
  post.published_at = new Date(Date.now() - 1000)
  await post.save()
  await t.artisan('posts:announce').expectsOutput('Announced 1 post.')

  events.assertDispatchedTimes(PostPublished, 1)
})

test('the scheduler runs posts:announce every minute, never two at once', async () => {
  const events = Schedule.events()
  expect(events.map((event) => [event.command, event.expression])).toEqual([['posts:announce', '* * * * *']])
  const [announce] = events
  expect(announce!.preventsOverlapping).toBe(true)
  // A killed run's lock is given up after ten minutes, not the default day.
  expect(announce!.expiresAt).toBe(10)

  // While a run holds its lock, the next minute's run skips.
  const lock = Cache.lock(announce!.mutexName(), 60)
  expect(await lock.get()).toBe(true)
  const post = await Post.factory().unannounced().create()

  await t.artisan('schedule:run')
  expect((await post.fresh())!.announced_at).toBeNull()

  await lock.release()
  await t.artisan('schedule:run')
  expect((await post.fresh())!.announced_at).toBeInstanceOf(Date)
})

test('PostPublished is handled on the queue, by SendPostLiveNotification', async () => {
  const queue = Queue.fake()
  const post = await Post.factory().create()

  await Event.dispatch(new PostPublished(post))

  queue.assertPushed(CallQueuedListener, (job) => job.listenerClass === 'SendPostLiveNotification')
})

test("the listener sends PostLive to the post's author, and to no one else", async () => {
  const notifications = Notification.fake()
  const [author, admin] = [await User.factory().create(), await User.factory().admin().create()]
  const post = await Post.factory().for(author, 'author').create()

  await new SendPostLiveNotification().handle(new PostPublished(post))

  notifications.assertSentTo(author, PostLive, (notification) => notification.post.id === post.id)
  notifications.assertNothingSentTo(admin)
})

test('the listener sends nothing for a post that is no longer live, or deleted', async () => {
  const notifications = Notification.fake()
  const draft = await Post.factory().draft().create()
  const deleted = await Post.factory().create()
  await deleted.delete()

  for (const post of [draft, deleted]) await new SendPostLiveNotification().handle(new PostPublished(post))

  notifications.assertNothingSent()
})

test('on the database queue, a post unpublished while its job waited is not announced', async () => {
  config({ 'queue.default': 'database' })
  const notifications = Notification.fake()
  const post = await Post.factory().create()

  await Event.dispatch(new PostPublished(post))
  await t.assertDatabaseCount('jobs', 1)

  // As the admin's Unpublish does, while the job waits.
  post.published_at = null
  post.announced_at = null
  await post.save()

  // The job stored the post as a reference, so the worker reads it again, as it is now.
  await t.artisan('queue:work', { '--stop-when-empty': true }).assertSuccessful()

  await t.assertDatabaseCount('jobs', 0)
  await t.assertDatabaseCount('failed_jobs', 0)
  notifications.assertNothingSent()
})

test('on the database queue, a post still live when its job runs is announced', async () => {
  config({ 'queue.default': 'database' })
  const notifications = Notification.fake()
  const author = await User.factory().create()
  const post = await Post.factory().for(author, 'author').create()

  await Event.dispatch(new PostPublished(post))
  await t.assertDatabaseCount('jobs', 1)
  notifications.assertNothingSent()

  await t.artisan('queue:work', { '--stop-when-empty': true }).assertSuccessful()

  await t.assertDatabaseCount('jobs', 0)
  notifications.assertSentTo(author, PostLive, (notification) => notification.post.id === post.id)
})

test('PostLive is an email and a line under the bell, sent as it is (its listener is the queued part)', async () => {
  const author = await User.factory().create({ name: 'Mira Okafor' })
  const post = await Post.factory().for(author, 'author').create({ title: 'Queues in practice' })
  const notification = new PostLive(post)

  expect(notification.via(author)).toEqual(['mail', 'database'])
  expect(notification.toArray(author)).toEqual({ message: '“Queues in practice” is live', url: '/posts/queues-in-practice' })
  expect('shouldQueue' in notification).toBe(false)

  const mail = notification.toMail(author)
  expect(mail.subjectLine).toBe('Your post is live')
  expect(mail.render().text).toContain('Hi Mira Okafor,')
  expect(mail.render().text).toContain('“Queues in practice” is live. Readers can find it on the home page now.')
  expect(mail.actionData).toMatchObject({ text: 'Read your post', url: expect.stringMatching(/^https?:\/\/[^/]+\/posts\/queues-in-practice$/) })
})

test('posts:announce, through the queued listener, mails the author and stores the notification the bell shows', async () => {
  const mail = Mail.fake()
  const author = await User.factory().create()
  const post = await Post.factory().for(author, 'author').unannounced().create({ title: 'Queues in practice' })

  await t.artisan('posts:announce').assertSuccessful()

  const stored = (await author.unreadNotifications().get()).all()
  expect(stored.map((notification) => [notification.type, notification.data])).toEqual([['PostLive', { message: '“Queues in practice” is live', url: `/posts/${post.slug}` }]])
  expect(mail.records.filter((record) => record.hasTo(author.email) && record.hasSubject('Your post is live'))).toHaveLength(1)
})
