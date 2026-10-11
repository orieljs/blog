import { Str } from '@orieljs/framework'
import { Storage } from '../Facades/Storage'
import { Post } from '../Models/Post'

/** Slugs a route under /posts/ already answers: a post titled "Create" must not hide the editor. */
const RESERVED = new Set(['create'])

export class PostObserver {
  /** Gives a new post a unique slug from its title: `my-post`, then `my-post-2`, ... */
  async creating(post: Post): Promise<void> {
    if (post.slug) return
    const base = Str.slug(post.title) || 'post'
    let slug = base
    for (let suffix = 2; RESERVED.has(slug) || (await Post.withTrashed().where('slug', slug).exists()); suffix++) {
      slug = `${base}-${suffix}`
    }
    post.slug = slug
  }

  /** Deletes the old cover file once the post points at its new one (so a failed save keeps the old file). */
  async updated(post: Post): Promise<void> {
    const previous = post.getOriginal<string | null>('cover_path')
    if (post.wasChanged('cover_path') && previous) await Storage.disk('public').delete(previous)
  }

  /** Deletes the cover file with the post (a soft delete keeps it, so the post can be restored). */
  async forceDeleted(post: Post): Promise<void> {
    if (post.cover_path) await Storage.disk('public').delete(post.cover_path)
  }
}
