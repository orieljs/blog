import { RefreshDatabase } from '@orieljs/framework/testing'
import { expect, test } from 'vitest'
import { Comment } from '../../app/Models/Comment'
import { Post } from '../../app/Models/Post'
import { User } from '../../app/Models/User'
import { TestCase } from '../TestCase'

TestCase.boot({ uses: [RefreshDatabase] })

test('only the author (or an admin) may update or delete a post', async () => {
  const [author, reader, admin] = [await User.factory().create(), await User.factory().create(), await User.factory().admin().create()]
  const post = await Post.factory().for(author, 'author').create()

  expect(await author.can('update', post)).toBe(true)
  expect(await author.can('delete', post)).toBe(true)
  expect(await reader.can('update', post)).toBe(false)
  expect(await reader.can('delete', post)).toBe(false)
  expect(await admin.can('update', post)).toBe(true)
  expect(await admin.can('delete', post)).toBe(true)
})

test("a comment may be deleted by its writer, the post's author or an admin", async () => {
  const [author, writer, other, admin] = [
    await User.factory().create(),
    await User.factory().create(),
    await User.factory().create(),
    await User.factory().admin().create(),
  ]
  const post = await Post.factory().for(author, 'author').create()
  const comment = await Comment.factory().for(post).for(writer, 'author').create()

  expect(await writer.can('delete', comment)).toBe(true)
  expect(await author.can('delete', comment)).toBe(true)
  expect(await admin.can('delete', comment)).toBe(true)
  expect(await other.can('delete', comment)).toBe(false)
})

test('the admin ability is the is_admin flag', async () => {
  const [user, admin] = [await User.factory().create(), await User.factory().admin().create()]

  expect(await user.can('admin')).toBe(false)
  expect(await admin.can('admin')).toBe(true)
  expect(admin.is_admin).toBe(true)
  expect(user.is_admin).toBe(false)
})
