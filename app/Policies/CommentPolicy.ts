import type { Comment } from '../Models/Comment'
import { Post } from '../Models/Post'
import type { User } from '../Models/User'

/** Admins pass every check before these run (Gate.before in AppServiceProvider). */
export class CommentPolicy {
  /** The comment's writer, or the author of the post it is on. */
  async delete(user: User, comment: Comment): Promise<boolean> {
    if (user.id === comment.user_id) return true
    // A page that lists comments sets their post once, so it doesn't run a query per comment.
    const post = comment.relationLoaded('post') ? comment.getRelation('post') : await Post.withTrashed().find(comment.post_id)
    return post?.user_id === user.id
  }
}
