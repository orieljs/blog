import type { ShouldQueue } from '@orieljs/framework/contracts'
import { PostPublished } from '../Events/PostPublished'
import { PostLive } from '../Notifications/PostLive'

/** Tells a post's author that it is live. On the queue, so posts:announce never waits for the mail to go out. */
export class SendPostLiveNotification implements ShouldQueue {
  readonly shouldQueue = true
  static listensTo = PostPublished

  async handle(event: PostPublished): Promise<void> {
    const { post } = event
    // The job may have waited: the post comes back from the database as it is now, perhaps unpublished or deleted.
    if (post.trashed() || post.status !== 'published') return

    const author = await post.author().first()
    await author?.notify(new PostLive(post))
  }
}
