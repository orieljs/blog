import { Live } from '@orieljs/framework'
import { RefreshDatabase } from '@orieljs/framework/testing'
import { expect, test } from 'vitest'
import Tags from '../../../app/Live/Admin/Tags'
import { Post } from '../../../app/Models/Post'
import { Tag } from '../../../app/Models/Tag'
import { User } from '../../../app/Models/User'
import { TestCase } from '../../TestCase'

const t = TestCase.boot({ uses: [RefreshDatabase] })

async function signInAdmin(): Promise<User> {
  const admin = await User.factory().admin().create()
  t.actingAs(admin)
  return admin
}

test('guests are sent to the login page and other users get 403', async () => {
  ;(await t.get('/admin/tags')).assertRedirect('/login')

  ;(await t.actingAs(await User.factory().create()).get('/admin/tags')).assertForbidden()
})

test('an admin sees the tags page with its nav link marked current', async () => {
  await signInAdmin()

  ;(await t.get('/admin/tags'))
    .assertOk()
    .assertSee('<title>Tags – Admin – ', false)
    .assertSee('<a class="nav-link" href="/admin/tags" aria-current="page" o:navigate>Tags</a>', false)
})

test('lists the tags by name, each with its address and how many posts carry it', async () => {
  await signInAdmin()
  const [routing, database] = [await Tag.create({ name: 'Routing' }), await Tag.create({ name: 'Database' })]
  const post = await Post.factory().create()
  await post.tags().sync([routing.id, database.id])
  await (await Post.factory().create()).tags().sync([routing.id])

  const tags = await Live.test(Tags)
  tags
    .assertSeeText('On 2 posts, at /tags/routing.', 'On 1 post, at /tags/database.')
    .assertSet(`names.${routing.id}`, 'Routing')
  expect(tags.html().indexOf('Database')).toBeLessThan(tags.html().indexOf('Routing'))
})

test('Create tag adds a tag, and its slug, from the name', async () => {
  await signInAdmin()

  const tags = await Live.test(Tags)
  ;(await (await tags.set('name', '  Message queues ')).call('create')).assertHasNoErrors().assertSet('name', '').assertSeeText('Created the tag “Message queues”.')

  await t.assertDatabaseHas('tags', { name: 'Message queues', slug: 'message-queues' })
})

test('a new tag needs a name of up to 50 characters, with a letter or number, whose address is free', async () => {
  await signInAdmin()
  await Tag.create({ name: 'Routing' })

  const tags = await Live.test(Tags)
  ;(await (await tags.set('name', ' ')).call('create')).assertHasErrors('name').assertSee('The name field is required.')
  ;(await (await tags.set('name', 'x'.repeat(51))).call('create')).assertSee('The name field must not be greater than 50 characters.')
  ;(await (await tags.set('name', '!!!')).call('create')).assertSee('The name must contain a letter or a number.')
  ;(await (await tags.set('name', 'routing')).call('create'))
    .assertSee('The name has already been taken.')
    .assertSeeHtml('aria-invalid="true" aria-describedby="name-error"', '<p class="error" id="name-error">The name has already been taken.</p>')

  expect(await Tag.query().count()).toBe(1)
})

test('a tag is renamed in place, and its slug follows the name', async () => {
  await signInAdmin()
  const tag = await Tag.create({ name: 'Live' })

  const tags = await Live.test(Tags)
  ;(await (await tags.set(`names.${tag.id}`, 'Live components')).call('rename', tag.id))
    .assertHasNoErrors()
    .assertSeeText('Renamed “Live” to “Live components”.')
    .assertSeeText('at /tags/live-components.')

  expect((await tag.fresh())!.slug).toBe('live-components')
})

test('a rename is checked like a new name, but may keep its own address', async () => {
  await signInAdmin()
  const [live, routing] = [await Tag.create({ name: 'Live' }), await Tag.create({ name: 'Routing' })]

  const tags = await Live.test(Tags)
  ;(await (await tags.set(`names.${live.id}`, 'routing')).call('rename', live.id))
    .assertHasErrors(`names.${live.id}`)
    .assertSeeHtml(`aria-describedby="tag-name-${live.id}-error"`, `<p class="error" id="tag-name-${live.id}-error">The name has already been taken.</p>`)
  ;(await (await tags.set(`names.${live.id}`, '')).call('rename', live.id)).assertSee('The name field is required.')
  ;(await (await tags.set(`names.${live.id}`, 'LIVE')).call('rename', live.id)).assertHasNoErrors().assertSeeText('Renamed “Live” to “LIVE”.')

  expect((await routing.fresh())!.name).toBe('Routing')
})

test('deleting the only tag on the last page moves back to the page before, which has tags', async () => {
  await signInAdmin()
  for (let n = 1; n <= 20; n++) await Tag.create({ name: `Topic ${String(n).padStart(2, '0')}` })
  const last = await Tag.create({ name: 'Zoning' })

  const tags = await Live.test(Tags)
  ;(await tags.call('nextPage')).assertSet('page', 2).assertSeeText('/tags/zoning').assertDontSee('Topic 20')

  ;(await tags.call('delete', last.id))
    .assertSet('page', 1)
    .assertSeeHtml('<a class="link" href="/tags/topic-01">/tags/topic-01</a>', '<a class="link" href="/tags/topic-20">/tags/topic-20</a>')
    .assertDontSee('No tags yet.')
})

test('Delete removes the tag from its posts, and leaves the posts alone', async () => {
  await signInAdmin()
  const tag = await Tag.create({ name: 'Tooling' })
  const posts = [await Post.factory().create(), await Post.factory().create()]
  for (const post of posts) await post.tags().sync([tag.id])

  const tags = await Live.test(Tags)
  tags.assertSeeHtml(`o:click="delete(${tag.id})"`, 'Delete<span class="sr-only"> the tag Tooling</span></button>')
  ;(await tags.call('delete', tag.id)).assertSeeText('Deleted the tag “Tooling”. It was on 2 posts.').assertSee('No tags yet.')

  await t.assertModelMissing(tag)
  await t.assertDatabaseCount('post_tag', 0)
  expect(await Post.query().count()).toBe(2)
})

test('Delete asks first, naming the tag and saying it can’t be undone', async () => {
  await signInAdmin()
  const tag = await Tag.create({ name: 'Tooling' })

  ;(await Live.test(Tags)).assertSeeHtml(`o:click="delete(${tag.id})" o:confirm="Delete the tag “Tooling”? This can’t be undone."`)
})
