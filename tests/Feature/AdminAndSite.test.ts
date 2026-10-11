import { Live } from '@orieljs/framework'
import { RefreshDatabase } from '@orieljs/framework/testing'
import { test } from 'vitest'
import Comments from '../../app/Live/Admin/Comments'
import Posts from '../../app/Live/Admin/Posts'
import Tags from '../../app/Live/Admin/Tags'
import { Comment } from '../../app/Models/Comment'
import { Post } from '../../app/Models/Post'
import { Tag } from '../../app/Models/Tag'
import { User } from '../../app/Models/User'
import { TestCase } from '../TestCase'

const t = TestCase.boot({ uses: [RefreshDatabase] })

test("an admin's Unpublish takes the post off the site for readers", async () => {
  const post = await Post.factory().create()
  t.actingAs(await User.factory().admin().create())
  await (await Live.test(Posts)).call('unpublish', post.id)

  ;(await t.actingAs(await User.factory().create()).get(`/posts/${post.slug}`)).assertNotFound()
})

test('a comment the admin hides leaves the post page, and comes back with Restore', async () => {
  const post = await Post.factory().create()
  const comment = await Comment.factory().for(post).create({ body: 'Hide me' })
  t.actingAs(await User.factory().admin().create())

  await (await Live.test(Comments)).call('hide', comment.id)
  ;(await t.get(`/posts/${post.slug}`)).assertInertia((page) => page.count('comments', 0))

  await (await Live.test(Comments)).call('restore', comment.id)
  ;(await t.get(`/posts/${post.slug}`)).assertInertia((page) => page.count('comments', 1).where('comments.0.body', 'Hide me'))
})

test('a renamed tag answers at its new address, and the old one is gone', async () => {
  const tag = await Tag.create({ name: 'Live' })
  t.actingAs(await User.factory().admin().create())
  const tags = await Live.test(Tags)
  await (await tags.set(`names.${tag.id}`, 'Live components')).call('rename', tag.id)

  ;(await t.get('/tags/live-components')).assertOk()
  ;(await t.get('/tags/live')).assertNotFound()
})

test('the admin links each post to its page and its editor, and each comment to its place on the page', async () => {
  const post = await Post.factory().create({ title: 'Linked' })
  const comment = await Comment.factory().for(post).create()
  t.actingAs(await User.factory().admin().create())

  ;(await Live.test(Posts))
    .assertSeeHtml(`<a class="link" href="/posts/${post.slug}">Linked</a>`)
    .assertSeeHtml(`<a class="btn btn-secondary" href="/posts/${post.id}/edit">Edit`)
  ;(await Live.test(Comments)).assertSeeHtml(`href="/posts/${post.slug}#comment-${comment.id}"`)
  // An admin may open any author's editor (Gate.before).
  ;(await t.get(`/posts/${post.id}/edit`)).assertOk()
})
