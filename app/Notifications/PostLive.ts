import { MailMessage, Notification, route } from '@orieljs/framework'
import type { Notifiable } from '@orieljs/framework/contracts'
import type { Post } from '../Models/Post'
import type { User } from '../Models/User'
import type { NotificationData } from './NotificationData'

/**
 * "Your post is live": an email and a line under the author's bell. Not queued itself: the listener that sends it,
 * SendPostLiveNotification, already runs on the queue.
 */
export class PostLive extends Notification {
  constructor(readonly post: Post) {
    super()
  }

  via(_notifiable: Notifiable): string[] {
    return ['mail', 'database']
  }

  toMail(notifiable: Notifiable): MailMessage {
    return new MailMessage()
      .subject('Your post is live')
      .greeting(`Hi ${(notifiable as User).name},`)
      .line(`“${this.post.title}” is live. Readers can find it on the home page now.`)
      .action('Read your post', route('posts.show', { post: this.post.slug }))
  }

  /** What the database channel stores, and the bell shows. */
  toArray(_notifiable: Notifiable): Record<string, unknown> {
    return { message: `“${this.post.title}” is live`, url: route('posts.show', { post: this.post.slug }, false) } satisfies NotificationData
  }
}
