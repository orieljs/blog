import { RefreshDatabase } from '@orieljs/framework/testing'
import { test } from 'vitest'
import { User } from '../../../app/Models/User'
import { TestCase } from '../../TestCase'

const t = TestCase.boot({ uses: [RefreshDatabase] })

test('guests are sent to the login page', async () => {
  ;(await t.get('/admin')).assertRedirect('/login')
})

test('a user who is not an admin gets 403', async () => {
  const user = await User.factory().create()

  ;(await t.actingAs(user).get('/admin')).assertForbidden()
})

test('an admin sees the overview in the admin layout, with the Live runtime', async () => {
  const admin = await User.factory().admin().create()

  ;(await t.actingAs(admin).get('/admin'))
    .assertOk()
    .assertSee('<title>Overview – Admin – ', false)
    .assertSee('aria-label="Admin"', false)
    .assertSee('Published posts')
    .assertSee('o:snapshot', false)
})
