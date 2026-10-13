import { Live } from '@orieljs/framework'
import { RefreshDatabase } from '@orieljs/framework/testing'
import { expect, test } from 'vitest'
import Users from '../../../app/Live/Admin/Users'
import { Post } from '../../../app/Models/Post'
import { User } from '../../../app/Models/User'
import { TestCase } from '../../TestCase'

const t = TestCase.boot({ uses: [RefreshDatabase] })

async function signInAdmin(): Promise<User> {
  const admin = await User.factory().admin().create({ name: 'Ada Admin', email: 'ada@example.com' })
  t.actingAs(admin)
  return admin
}

test('guests are sent to the login page and other users get 403', async () => {
  ;(await t.get('/admin/users')).assertRedirect('/login')

  ;(await t.actingAs(await User.factory().create()).get('/admin/users')).assertForbidden()
})

test('an admin sees the users page with its nav link marked current', async () => {
  await signInAdmin()

  ;(await t.get('/admin/users'))
    .assertOk()
    .assertSee('<title>Users – Admin – ', false)
    .assertSee('<a class="nav-link" href="/admin/users" aria-current="page" o:navigate>Users</a>', false)
})

test('lists the users by name, with their email, their posts and who is an admin', async () => {
  await signInAdmin()
  const mira = await User.factory().create({ name: 'Mira Okafor', email: 'mira@example.com' })
  await Post.factory().count(2).for(mira, 'author').create()

  const users = await Live.test(Users)
  users
    .assertSee('Ada Admin', 'ada@example.com', 'Mira Okafor', 'mira@example.com, 2 posts')
    .assertSeeHtml('Ada Admin <span class="ml-3 text-accent">Admin</span>')
  expect(users.html().indexOf('Ada Admin')).toBeLessThan(users.html().indexOf('Mira Okafor'))
  users.assertSeeHtml(`o:click="grantAdmin(${mira.id})"`, 'Make admin<span class="sr-only"> Mira Okafor</span></button>')
})

test('Make admin and Revoke admin change the flag, and say so', async () => {
  await signInAdmin()
  const mira = await User.factory().create({ name: 'Mira Okafor' })

  const users = await Live.test(Users)
  ;(await users.call('grantAdmin', mira.id))
    .assertSeeText('Mira Okafor is an admin now.')
    .assertSeeHtml(`o:click="revokeAdmin(${mira.id})"`, 'Mira Okafor <span class="ml-3 text-accent">Admin</span>')
  expect((await mira.fresh())!.is_admin).toBe(true)

  ;(await users.call('revokeAdmin', mira.id)).assertSeeText('Mira Okafor is no longer an admin.')
  expect((await mira.fresh())!.is_admin).toBe(false)
})

test('your own row has no button, and the action refuses your own account', async () => {
  const admin = await signInAdmin()

  const users = await Live.test(Users)
  users.assertSee('This is you.').assertDontSee(`revokeAdmin(${admin.id})`, `grantAdmin(${admin.id})`)

  ;(await users.call('revokeAdmin', admin.id)).assertSeeText('You can’t change your own admin rights.')
  expect((await admin.fresh())!.is_admin).toBe(true)
})

test('a crafted request with your own id as a string is refused too', async () => {
  const admin = await signInAdmin()

  const users = await Live.test(Users)
  ;(await users.call('revokeAdmin', String(admin.id))).assertSeeText('You can’t change your own admin rights.')
  expect((await admin.fresh())!.is_admin).toBe(true)
})

test('the browser can call only the two named actions', async () => {
  await signInAdmin()
  const mira = await User.factory().create()

  const users = await Live.test(Users)
  await expect(users.call('setAdmin', mira.id, true)).rejects.toThrow('Unable to call component method')
  expect((await mira.fresh())!.is_admin).toBe(false)
})

test('Revoke admin asks first; Make admin doesn’t', async () => {
  await signInAdmin()
  const mira = await User.factory().admin().create({ name: 'Mira Okafor' })
  const priya = await User.factory().create({ name: 'Priya Raman' })

  const users = await Live.test(Users)
  users.assertSeeHtml(`o:click="revokeAdmin(${mira.id})" o:confirm="Remove Mira Okafor’s admin rights?"`)
  users.assertSeeHtml(`o:click="grantAdmin(${priya.id})">`)
})
