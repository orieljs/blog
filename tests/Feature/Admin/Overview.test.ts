import { Live } from '@orieljs/framework'
import { RefreshDatabase } from '@orieljs/framework/testing'
import { expect, test } from 'vitest'
import Overview from '../../../app/Live/Admin/Overview'
import { Comment } from '../../../app/Models/Comment'
import { Post } from '../../../app/Models/Post'
import { User } from '../../../app/Models/User'
import { TestCase } from '../../TestCase'

const t = TestCase.boot({ uses: [RefreshDatabase] })

test('counts posts in each state, comments and users', async () => {
  t.actingAs(await User.factory().admin().create())
  await Post.factory().count(2).create()
  await Post.factory().scheduled().create()
  await Post.factory().draft().create()
  const post = await Post.factory().create()
  await Comment.factory().for(post).create()

  ;(await Live.test(Overview))
    .assertSeeHtml('<dt class="text-dim">Published posts</dt><dd class="text-heading font-semibold">3</dd>')
    .assertSeeHtml('<dt class="text-dim">Scheduled posts</dt><dd class="text-heading font-semibold">1</dd>')
    .assertSeeHtml('<dt class="text-dim">Drafts</dt><dd class="text-heading font-semibold">1</dd>')
    .assertSeeHtml('<dt class="text-dim">Comments</dt><dd class="text-heading font-semibold">1</dd>')
})

test('recent activity: posts that went live and new comments, newest first', async () => {
  t.actingAs(await User.factory().admin().create())
  const mira = await User.factory().create({ name: 'Mira Okafor' })
  const tomas = await User.factory().create({ name: 'Tomás Lindqvist' })
  const post = await Post.factory().for(mira, 'author').create({ title: 'Queues in practice', published_at: new Date('2026-10-01T09:00:00Z') })
  await Comment.factory().for(post).for(tomas, 'author').create({ created_at: new Date('2026-10-02T09:00:00Z') })
  await (await Comment.factory().for(post).for(tomas, 'author').create({ created_at: new Date('2026-10-03T09:00:00Z') })).delete()
  await Post.factory().for(mira, 'author').scheduled().create({ title: 'Not yet' })

  const overview = await Live.test(Overview)
  overview.assertSee('Recent activity', 'Tomás Lindqvist commented on “Queues in practice”.', '“Queues in practice” went live, by Mira Okafor.').assertDontSee('Not yet')
  expect(overview.html().indexOf('commented on')).toBeLessThan(overview.html().indexOf('went live'))
  expect(overview.html().match(/commented on/g)).toHaveLength(1)
})

test('with nothing yet, the activity list says what will show up there', async () => {
  t.actingAs(await User.factory().admin().create())

  ;(await Live.test(Overview)).assertSee('Nothing has happened yet. Posts going live and new comments show up here.')
})
