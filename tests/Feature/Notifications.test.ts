import { randomUUID } from 'node:crypto'
import { RefreshDatabase } from '@orieljs/framework/testing'
import { afterEach, expect, test, vi } from 'vitest'
import { User } from '../../app/Models/User'
import { TestCase } from '../TestCase'

const t = TestCase.boot({ uses: [RefreshDatabase] })

afterEach(() => {
  vi.useRealTimers()
})

/** A stored notification, as the database channel writes one. Returns its id. */
async function notify(user: User, { read = false, message = 'Mira Okafor commented on “Hello”' } = {}): Promise<string> {
  const id = randomUUID()
  await user.notifications().create({
    id,
    type: 'NewComment',
    data: { message, url: '/posts/hello#comment-1' },
    read_at: read ? new Date() : null,
  })
  return id
}

test('guests share no user and no unread notifications', async () => {
  ;(await t.get('/login')).assertInertia((page) => page.where('auth.user', null).where('unreadNotifications', 0))
})

test('every page shares the user, whether they are an admin, and their unread count', async () => {
  const user = await User.factory().create({ name: 'Mira Okafor' })
  await notify(user)
  await notify(user)
  await notify(user, { read: true })
  await notify(await User.factory().create())

  ;(await t.actingAs(user).get('/dashboard')).assertInertia((page) =>
    page.where('auth.user.id', user.id).where('auth.user.name', 'Mira Okafor').where('auth.user.is_admin', false).where('unreadNotifications', 2),
  )
  ;(await t.actingAs(await User.factory().admin().create()).get('/dashboard')).assertInertia((page) => page.where('auth.user.is_admin', true))
})

test('guests are sent to log in', async () => {
  ;(await t.get('/notifications')).assertRedirect('/login')
  ;(await t.post('/notifications/read-all')).assertRedirect('/login')
  ;(await t.get(`/notifications/${randomUUID()}`)).assertRedirect('/login')
})

test('the notifications page lists what the bell counts, newest first, read or not', async () => {
  vi.useFakeTimers({ now: new Date('2026-10-10T09:00:00Z'), toFake: ['Date'] })
  const user = await User.factory().create()
  await notify(user, { message: 'Older', read: true })
  vi.setSystemTime(new Date('2026-10-10T10:00:00Z'))
  await notify(user, { message: 'Newer' })
  await notify(await User.factory().create(), { message: 'Someone else’s' })
  vi.useRealTimers()

  ;(await t.actingAs(user).get('/notifications')).assertOk().assertInertia((page) =>
    page
      .component('Notifications/Index')
      .count('notifications', 2)
      .where('notifications.0.message', 'Newer')
      .where('notifications.0.read_at', null)
      .where('notifications.0.created_at', '2026-10-10T10:00:00.000Z')
      .where('notifications.1.message', 'Older')
      .whereNotNull('notifications.1.read_at')
      .missing('notifications.0.data')
      .missing('notifications.0.url')
      .where('unreadNotifications', 1),
  )
})

test('fifteen a page', async () => {
  const user = await User.factory().create()
  for (let n = 0; n < 16; n++) await notify(user)

  ;(await t.actingAs(user).get('/notifications')).assertInertia((page) => page.count('notifications', 15).count('links', 4))
  ;(await t.actingAs(user).get('/notifications?page=2')).assertInertia((page) => page.count('notifications', 1))
})

test('Mark all as read clears the count, for this user only', async () => {
  const [user, other] = [await User.factory().create(), await User.factory().create()]
  await notify(user)
  await notify(user)
  await notify(other)

  const response = await t.actingAs(user).from('/notifications').post('/notifications/read-all')

  response.assertRedirect('/notifications').assertSessionHas('status', 'All notifications marked as read.')
  expect(await user.unreadNotifications().count()).toBe(0)
  expect(await other.unreadNotifications().count()).toBe(1)
  ;(await t.actingAs(user).get('/notifications')).assertInertia((page) =>
    page.where('unreadNotifications', 0).where('status', 'All notifications marked as read.').whereNotNull('notifications.0.read_at'),
  )
})

test('opening a notification marks it read and goes where it leads', async () => {
  const user = await User.factory().create()
  const opened = await notify(user)
  await notify(user)

  ;(await t.actingAs(user).get(`/notifications/${opened}`)).assertRedirect('/posts/hello#comment-1')

  expect((await user.notifications().where('id', opened).first())!.read_at).not.toBeNull()
  expect(await user.unreadNotifications().count()).toBe(1)
})

test("someone else's notification is a 404, and stays unread", async () => {
  const [user, other] = [await User.factory().create(), await User.factory().create()]
  const theirs = await notify(other)

  ;(await t.actingAs(user).get(`/notifications/${theirs}`)).assertNotFound()
  // On Postgres the id is a uuid column, where anything else would be a query error: the route only takes UUIDs.
  ;(await t.actingAs(user).get('/notifications/not-a-uuid')).assertNotFound()

  expect(await other.unreadNotifications().count()).toBe(1)
})
