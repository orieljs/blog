import { randomUUID } from 'node:crypto'
import { DB } from '@orieljs/framework'
import { RefreshDatabase, travelBack, travelTo } from '@orieljs/framework/testing'
import { afterEach, expect, test } from 'vitest'
import { User } from '../../app/Models/User'
import { TestCase } from '../TestCase'

const t = TestCase.boot({ uses: [RefreshDatabase] })

afterEach(() => {
  travelBack()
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
  travelTo(new Date('2026-10-10T09:00:00Z'))
  const user = await User.factory().create()
  await notify(user, { message: 'Older', read: true })
  travelTo(new Date('2026-10-10T10:00:00Z'))
  await notify(user, { message: 'Newer' })
  await notify(await User.factory().create(), { message: 'Someone else’s' })
  travelBack()

  ;(await t.actingAs(user).get('/notifications')).assertOk().assertInertia((page) =>
    page
      .component('Notifications/Index')
      .count('notifications.data', 2)
      .where('notifications.data.0.message', 'Newer')
      .where('notifications.data.0.read_at', null)
      .where('notifications.data.0.created_at', '2026-10-10T10:00:00.000Z')
      .where('notifications.data.1.message', 'Older')
      .whereNotNull('notifications.data.1.read_at')
      .missing('notifications.data.0.data')
      .missing('notifications.data.0.url')
      .where('unreadNotifications', 1),
  )
})

test('fifteen a page', async () => {
  const user = await User.factory().create()
  for (let n = 0; n < 16; n++) await notify(user)

  ;(await t.actingAs(user).get('/notifications')).assertInertia((page) => page.count('notifications.data', 15).count('notifications.links', 4))
  ;(await t.actingAs(user).get('/notifications?page=2')).assertInertia((page) => page.count('notifications.data', 1))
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
    page.where('unreadNotifications', 0).where('status', 'All notifications marked as read.').whereNotNull('notifications.data.0.read_at'),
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

test('an id that is not a UUID is a 404 before any query on the notifications', async () => {
  const user = await User.factory().create()
  await notify(user)
  t.actingAs(user)

  DB.enableQueryLog()
  DB.flushQueryLog()
  ;(await t.get('/notifications/not-a-uuid')).assertNotFound()
  const queries = DB.getQueryLog().map((logged) => logged.query)
  DB.disableQueryLog()

  expect(queries.filter((sql) => sql.includes('notifications'))).toEqual([])
})

test('a UUID written in capitals opens the same notification, on every database', async () => {
  const user = await User.factory().create()
  const id = await notify(user)

  ;(await t.actingAs(user).get(`/notifications/${id.toUpperCase()}`)).assertRedirect('/posts/hello#comment-1')
  expect(await user.unreadNotifications().count()).toBe(0)
})
