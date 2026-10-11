import { RefreshDatabase } from '@orieljs/framework/testing'
import { test } from 'vitest'
import { Post } from '../../app/Models/Post'
import { User } from '../../app/Models/User'
import { TestCase } from '../TestCase'

const t = TestCase.boot({ uses: [RefreshDatabase] })

const hours = (n: number) => new Date(Date.now() + n * 60 * 60 * 1000)

test('guests are redirected to the login page, and unverified users to verify their email', async () => {
  ;(await t.get('/dashboard')).assertRedirect('/login')
  ;(await t.actingAs(await User.factory().unverified().create()).get('/dashboard')).assertRedirect('/verify-email')
})

test("My posts: the user's own drafts, scheduled and published posts, each group in its order", async () => {
  const author = await User.factory().create()
  await Post.factory().for(author, 'author').draft().create({ title: 'Older draft', updated_at: hours(-5) })
  await Post.factory().for(author, 'author').draft().create({ title: 'Newer draft', updated_at: hours(-1) })
  await Post.factory().for(author, 'author').scheduled(hours(48)).create({ title: 'Later' })
  await Post.factory().for(author, 'author').scheduled(hours(2)).create({ title: 'Sooner' })
  await Post.factory().for(author, 'author').create({ title: 'Last week', published_at: hours(-170) })
  await Post.factory().for(author, 'author').create({ title: 'Yesterday', published_at: hours(-24) })
  await Post.factory().create({ title: 'Someone else’s' })

  ;(await t.actingAs(author).get('/dashboard')).assertOk().assertInertia((page) =>
    page
      .component('Dashboard')
      .where('drafts', (rows: Array<{ title: string }>) => rows.map((row) => row.title).join() === 'Newer draft,Older draft')
      .where('scheduled', (rows: Array<{ title: string }>) => rows.map((row) => row.title).join() === 'Sooner,Later')
      .where('published', (rows: Array<{ title: string }>) => rows.map((row) => row.title).join() === 'Yesterday,Last week')
      .where('drafts.0.status', 'draft')
      .where('scheduled.0.status', 'scheduled')
      .where('published.0.slug', 'yesterday')
      .where('published.0.can', { update: true, delete: true })
      .where('status', null),
  )
})

test('the message from the last save is shown once', async () => {
  const author = await User.factory().create()

  ;(await t.actingAs(author).post('/posts', { title: 'Hello', excerpt: 'Hi.', body: 'Text.', action: 'draft' })).assertRedirect('/dashboard')
  ;(await t.actingAs(author).get('/dashboard')).assertInertia((page) => page.where('status', 'Draft saved.').where('drafts.0.title', 'Hello'))
  ;(await t.actingAs(author).get('/dashboard')).assertInertia((page) => page.where('status', null))
})

test('an admin sees only their own posts here (the admin area has everyone’s)', async () => {
  const admin = await User.factory().admin().create()
  await Post.factory().create({ title: 'By an author' })
  await Post.factory().for(admin, 'author').create({ title: 'By the admin' })

  ;(await t.actingAs(admin).get('/dashboard')).assertInertia((page) => page.count('published', 1).where('published.0.title', 'By the admin'))
})
