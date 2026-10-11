import { RefreshDatabase } from '@orieljs/framework/testing'
import { test } from 'vitest'
import { Post } from '../../../app/Models/Post'
import { User } from '../../../app/Models/User'
import { TestCase } from '../../TestCase'
import { clickOn, snapshotOn } from './live'

const t = TestCase.boot({ uses: [RefreshDatabase] })

/** Signs in through the login form, so every request loads the user afresh from the session, as in a browser. */
async function logIn(user: User): Promise<void> {
  ;(await t.post('/login', { email: user.email, password: 'password' })).assertRedirect('/dashboard')
}

test('an admin who loses the flag gets 403 on their next click, and the action never runs', async () => {
  const admin = await User.factory().admin().create()
  const post = await Post.factory().create()
  await logIn(admin)
  const snapshot = snapshotOn((await t.get('/admin/posts')).assertOk().content)
  ;(await clickOn(t, snapshot, '$refresh')).assertOk()

  await User.query().whereKey(admin.id).update({ is_admin: false })

  ;(await clickOn(t, snapshot, 'delete', post.id)).assertForbidden()
  await t.assertNotSoftDeleted('posts', { id: post.id })
})

test("another user can't replay an admin's page: 403", async () => {
  const [admin, reader] = [await User.factory().admin().create(), await User.factory().create()]
  const post = await Post.factory().create()
  await logIn(admin)
  const snapshot = snapshotOn((await t.get('/admin/posts')).content)
  ;(await t.post('/logout')).assertRedirect('/')

  await logIn(reader)
  ;(await clickOn(t, snapshot, 'delete', post.id)).assertForbidden()

  ;(await t.post('/logout')).assertRedirect('/')
  ;(await clickOn(t, snapshot, 'delete', post.id)).assertUnauthorized()
  await t.assertNotSoftDeleted('posts', { id: post.id })
})
