import { Storage } from '@orieljs/framework'
import { RefreshDatabase } from '@orieljs/framework/testing'
import { test } from 'vitest'
import { Post } from '../../app/Models/Post'
import { Tag } from '../../app/Models/Tag'
import { User } from '../../app/Models/User'
import { TestCase } from '../TestCase'

const t = TestCase.boot({ uses: [RefreshDatabase] })

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000)

test('the home page leads with the newest published post, then lists the rest', async () => {
  const author = await User.factory().create({ name: 'Mira Okafor', email: 'mira@example.com' })
  const routing = await Tag.factory().create({ name: 'Routing' })
  await Post.factory().for(author, 'author').create({ title: 'Older', published_at: daysAgo(3), cover_path: 'covers/older.png' })
  const newer = await Post.factory().for(author, 'author').create({ title: 'Newer', excerpt: 'The newest one.', published_at: daysAgo(1) })
  await newer.tags().sync([routing.id])
  await Post.factory().draft().create({ title: 'A draft' })
  await Post.factory().scheduled().create({ title: 'Coming soon' })

  ;(await t.get('/')).assertOk().assertInertia((page) =>
    page
      .component('Home')
      .where('lead.title', 'Newer')
      .where('lead.slug', 'newer')
      .where('lead.excerpt', 'The newest one.')
      .where('lead.cover_url', null)
      .where('lead.author', { name: 'Mira Okafor' })
      .where('lead.tags', [{ name: 'Routing', slug: 'routing' }])
      .missing('lead.body')
      .count('posts.data', 2)
      .where('posts.data.0.title', 'Newer')
      .where('posts.data.1.title', 'Older')
      .where('posts.data.1.cover_url', Storage.disk('public').url('covers/older.png'))
      .where('filters', { q: '', tag: '' })
      .where('tags', [{ name: 'Routing', slug: 'routing' }]),
  )
})

test('ten posts a page; later pages have no lead story', async () => {
  for (let day = 1; day <= 12; day++) await Post.factory().create({ title: `Post ${day}`, published_at: daysAgo(day) })

  ;(await t.get('/')).assertInertia((page) =>
    page.where('lead.title', 'Post 1').count('posts.data', 10).where('posts.data.0.title', 'Post 1').where('posts.data.9.title', 'Post 10').count('posts.links', 4).where('posts.links.1.label', '1').where('posts.links.1.active', true).whereContains('posts.links.2.url', '?page=2'),
  )
  ;(await t.get('/?page=2')).assertInertia((page) => page.where('lead', null).count('posts.data', 2).where('posts.data.0.title', 'Post 11'))
})

test('?q= searches titles and excerpts, ignoring case, and the page links keep it', async () => {
  await Post.factory().create({ title: 'Queues in practice', excerpt: 'Workers.', published_at: daysAgo(1) })
  await Post.factory().create({ title: 'Routing', excerpt: 'A QUEUE of routes.', published_at: daysAgo(2) })
  await Post.factory().create({ title: 'Testing', excerpt: 'Nothing about it.', published_at: daysAgo(3) })
  await Post.factory().draft().create({ title: 'A queue draft' })

  ;(await t.get('/?q=queue')).assertInertia((page) =>
    page
      .where('lead', null)
      .count('posts.data', 2)
      .where('posts.data.0.title', 'Queues in practice')
      .where('posts.data.1.title', 'Routing')
      .where('filters.q', 'queue')
      .whereContains('posts.links.1.url', '?q=queue&page=1'),
  )
  ;(await t.get('/?q=nothing-matches')).assertInertia((page) => page.count('posts.data', 0).where('lead', null))
})

test('?tag= keeps the posts with that tag, and works with ?q=', async () => {
  const [routing, testing] = [await Tag.factory().create({ name: 'Routing' }), await Tag.factory().create({ name: 'Testing' })]
  const first = await Post.factory().create({ title: 'Named routes', published_at: daysAgo(1) })
  const second = await Post.factory().create({ title: 'Route groups', published_at: daysAgo(2) })
  const other = await Post.factory().create({ title: 'Named tests', published_at: daysAgo(3) })
  await first.tags().sync([routing.id])
  await second.tags().sync([routing.id, testing.id])
  await other.tags().sync([testing.id])

  ;(await t.get('/?tag=routing')).assertInertia((page) =>
    page.where('lead', null).count('posts.data', 2).where('posts.data.0.title', 'Named routes').where('filters.tag', 'routing'),
  )
  ;(await t.get('/?tag=routing&q=named')).assertInertia((page) => page.count('posts.data', 1).where('posts.data.0.title', 'Named routes'))
  ;(await t.get('/?tag=unknown')).assertOk().assertInertia((page) => page.count('posts.data', 0))
})

test('odd query strings are read as plain text, never an error', async () => {
  await Post.factory().create({ title: 'Hello' })

  ;(await t.get('/?q[]=x&tag[a]=1&page=abc')).assertOk().assertInertia((page) => page.component('Home'))
  // As in Laravel, the term goes into the pattern as typed: % and _ are wildcards.
  ;(await t.get('/?q=%25')).assertOk().assertInertia((page) => page.where('lead', null).count('posts.data', 1))
})
