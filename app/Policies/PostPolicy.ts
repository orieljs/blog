import type { Post } from '../Models/Post'
import type { User } from '../Models/User'

/** Admins pass every check before these run (Gate.before in AppServiceProvider). */
export class PostPolicy {
  update(user: User, post: Post): boolean {
    return user.id === post.user_id
  }

  delete(user: User, post: Post): boolean {
    return user.id === post.user_id
  }
}
