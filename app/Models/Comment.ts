import { Model, type HasFactory } from '@orieljs/framework'
import type CommentFactory from '../../database/factories/CommentFactory'
import { Post } from './Post'
import { User } from './User'

export class Comment extends Model {
  declare static factory: HasFactory<CommentFactory>

  /** Moderation hides a comment by soft-deleting it; an admin can restore it. */
  protected override softDeletes = true
  protected override fillable: string[] = ['body', 'user_id']

  post() {
    return this.belongsTo(Post)
  }

  /** The user who wrote the comment. */
  author() {
    return this.belongsTo(User, 'user_id')
  }
}
