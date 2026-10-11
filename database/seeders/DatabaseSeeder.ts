import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Seeder } from '@orieljs/framework'
import { Storage } from '../../app/Facades/Storage'
import { Comment } from '../../app/Models/Comment'
import { Post } from '../../app/Models/Post'
import { Tag } from '../../app/Models/Tag'
import { User } from '../../app/Models/User'
import { bodyFor, COMMENTS, POSTS, TAGS } from './content'

const COVERS = ['violet-hour', 'late-light', 'pale-ridge', 'cold-moon', 'second-hills', 'nightfall']
const MINUTE = 60 * 1000
const DAY = 24 * 60 * MINUTE

/**
 * The demo data: an admin, three authors, every tag, thirty posts (live, scheduled and drafts, about half with a
 * cover) and comments. Every account's password is "password".
 */
export default class DatabaseSeeder extends Seeder {
  async run(): Promise<void> {
    const admin = await User.factory().admin().create({ name: 'Admin', email: 'admin@example.com' })
    const authors = [
      await User.factory().create({ name: 'Mira Okafor', email: 'mira@example.com' }),
      await User.factory().create({ name: 'Tomás Lindqvist', email: 'tomas@example.com' }),
      await User.factory().create({ name: 'Priya Raman', email: 'priya@example.com' }),
    ]
    const readers = [admin, ...authors]

    const tags = new Map<string, Tag>()
    for (const name of TAGS) tags.set(name, await Tag.create({ name }))

    const disk = Storage.disk('public')
    await disk.deleteDirectory('covers')
    const now = Date.now()

    for (const [index, entry] of POSTS.entries()) {
      const author = index === 0 ? admin : authors[index % authors.length]!
      const status = statusFor(index)
      const publishedAt =
        status === 'draft' ? null : status === 'scheduled' ? new Date(now + scheduleOffset(index)) : new Date(now - (index + 1) * 2 * DAY + index * 37 * MINUTE)

      let coverPath: string | null = null
      if (index % 2 === 0) {
        coverPath = `covers/seed-${index + 1}.png`
        await disk.put(coverPath, await readFile(join(import.meta.dirname, 'covers', `${COVERS[(index / 2) % COVERS.length]}.png`)))
      }

      const post = await Post.factory()
        .for(author, 'author')
        .create({
          title: entry.title,
          excerpt: entry.excerpt,
          body: bodyFor(entry),
          cover_path: coverPath,
          published_at: publishedAt,
          // Live posts were announced when they went live; scheduled ones wait for posts:announce.
          announced_at: status === 'published' ? publishedAt : null,
        })
      await post.tags().sync(entry.tags.map((name) => tags.get(name)!.id))

      if (status !== 'published') continue
      for (let n = 0; n < (index * 7) % 4; n++) {
        const reader = readers[(index + n + 1) % readers.length]!
        if (reader.id === author.id) continue
        await Comment.factory()
          .for(post)
          .for(reader, 'author')
          .create({ body: COMMENTS[(index + n) % COMMENTS.length]!, created_at: new Date(publishedAt!.getTime() + (n + 1) * 3 * 60 * MINUTE) })
      }
    }
  }
}

/** Posts 25–27 are scheduled and 28–30 are drafts; the rest are live. */
function statusFor(index: number): 'published' | 'scheduled' | 'draft' {
  if (index >= 27) return 'draft'
  if (index >= 24) return 'scheduled'
  return 'published'
}

/** The first scheduled post goes live ten minutes after seeding, so `npm run dev` shows it appear; then days later. */
function scheduleOffset(index: number): number {
  return [10 * MINUTE, 2 * DAY, 5 * DAY][index - 24]!
}
