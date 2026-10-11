import { abortUnless, back, request } from '@orieljs/framework'
import type { Comment } from '../../Models/Comment'
import type { Post } from '../../Models/Post'
import type { User } from '../../Models/User'
import { NewComment } from '../../Notifications/NewComment'
import { CommentRequest } from '../Requests/CommentRequest'
import { Controller } from './Controller'

export class CommentController extends Controller {
  /** Store a comment by the logged-in user, and tell the post's author unless they wrote it. */
  async store(post: Post) {
    const user = request().user<User>()!
    // Readers can comment on what they can read: live posts, or a draft its author (or an admin) is looking at.
    abortUnless(post.status === 'published' || (await user.can('update', post)), 404)
    const { body } = await CommentRequest.validate<{ body: string }>()

    const comment = await post.comments().create({ body, user_id: user.id })

    if (post.user_id !== user.id) {
      await post.load('author')
      await post.getRelation('author')!.notify(new NewComment(comment.setRelation('post', post).setRelation('author', user)))
    }

    return back().with('status', 'Comment posted.')
  }

  /** Hide a comment (a soft delete): its writer, the post's author or an admin may. */
  async destroy(comment: Comment) {
    await this.authorize('delete', comment)

    await comment.delete()

    return back().with('status', 'Comment deleted.')
  }
}
