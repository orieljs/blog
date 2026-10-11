import { Storage as StorageFacade } from '@orieljs/framework'
import { RefreshDatabase } from '@orieljs/framework/testing'
import { expect, test } from 'vitest'
import { Comment } from '../../app/Models/Comment'
import { Post } from '../../app/Models/Post'
import { Tag } from '../../app/Models/Tag'
import { User } from '../../app/Models/User'
import { TestCase } from '../TestCase'

const t = TestCase.boot({ uses: [RefreshDatabase] })

test('the seeder creates the demo accounts, posts in every state, tags, covers and comments', async () => {
  const disk = StorageFacade.fake('public')

  await t.runSeeder()

  const admin = await User.where('email', 'admin@example.com').first()
  expect(admin?.is_admin).toBe(true)
  expect(await User.query().count()).toBe(4)
  expect(await Tag.query().count()).toBe(8)
  expect(await Post.query().count()).toBe(30)
  expect(await Post.published().count()).toBe(24)
  expect(await Post.scheduled().count()).toBe(3)
  expect(await Post.drafts().count()).toBe(3)
  expect(await Comment.query().count()).toBeGreaterThan(20)
  expect(await Post.published().whereNull('announced_at').count()).toBe(0)

  const covered = await Post.query().whereNotNull('cover_path').get()
  expect(covered.count()).toBe(15)
  for (const post of covered.all()) expect(await disk.exists(post.cover_path!)).toBe(true)
})
