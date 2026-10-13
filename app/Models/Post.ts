import { Model, now, Storage, type Builder, type CastDefinition, type HasFactory } from '@orieljs/framework'
import type PostFactory from '../../database/factories/PostFactory'
import { Comment } from './Comment'
import { Tag } from './Tag'
import { User } from './User'

/** Where a post is in its life: no `published_at` is a draft, a future one is scheduled, a past one is live. */
export type PostStatus = 'draft' | 'scheduled' | 'published'

export class Post extends Model {
  declare static factory: HasFactory<PostFactory>

  protected override softDeletes = true
  protected override fillable: string[] = ['title', 'excerpt', 'body', 'cover_path', 'published_at']
  protected override casts: Readonly<Record<string, CastDefinition>> = { published_at: 'datetime', announced_at: 'datetime' }
  protected override appends: string[] = ['status', 'cover_url']

  /** The user who wrote the post. */
  author() {
    return this.belongsTo(User, 'user_id')
  }

  tags() {
    return this.belongsToMany(Tag)
  }

  comments() {
    // Each comment loaded through its post knows that post, so CommentPolicy needn't query it again.
    return this.hasMany(Comment).chaperone()
  }

  /** Live posts. The date is compared with now, so a scheduled post appears on time without a job. */
  static scopePublished(query: Builder<Post>) {
    return query.whereNotNull('published_at').where('published_at', '<=', now())
  }

  /** Posts with a publish date still to come. */
  static scopeScheduled(query: Builder<Post>) {
    return query.where('published_at', '>', now())
  }

  /** Posts with no publish date. */
  static scopeDrafts(query: Builder<Post>) {
    return query.whereNull('published_at')
  }

  getStatusAttribute(): PostStatus {
    const publishedAt = this.published_at
    if (publishedAt === null) return 'draft'
    return publishedAt.getTime() > now().getTime() ? 'scheduled' : 'published'
  }

  /** The cover's public URL (`storage:link` serves the public disk under /storage). */
  getCoverUrlAttribute(): string | null {
    return this.cover_path === null ? null : Storage.disk('public').url(this.cover_path)
  }
}
