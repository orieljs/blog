import { RefreshDatabase } from '@orieljs/framework/testing'
import { expect, test } from 'vitest'
import { Post } from '../../../app/Models/Post'
import { Tag } from '../../../app/Models/Tag'
import { TestCase } from '../../TestCase'

TestCase.boot({ uses: [RefreshDatabase] })

test('a tag slug follows its name, also after a rename', async () => {
  const tag = await Tag.create({ name: 'Background Jobs' })
  expect(tag.slug).toBe('background-jobs')

  await tag.update({ name: 'Queues' })
  expect((await tag.fresh())!.slug).toBe('queues')
})

test('a tag lists its posts', async () => {
  const tag = await Tag.factory().create()
  const post = await Post.factory().create()
  await post.tags().attach(tag.id)

  expect((await tag.posts().get()).pluck('id').all()).toEqual([post.id])
})
