import { MailMessage, Notification, route, url } from '@orieljs/framework'
import type { Notifiable, ShouldQueue } from '@orieljs/framework/contracts'
import type { Comment } from '../Models/Comment'
import type { NotificationData } from './NotificationData'

/** Tells a post's author about a new comment, by mail and under the bell. */
export class NewComment extends Notification implements ShouldQueue {
  /** Sent by the queue worker (`node oriel queue:work`; `npm run dev` starts one). */
  readonly shouldQueue = true

  /** Who wrote the comment, on which post, and where it is: worked out now, so the worker has them as text. */
  readonly writer: string
  readonly title: string
  readonly url: string

  /** The comment, with its `post` and `author` relations loaded. */
  constructor(readonly comment: Comment) {
    super()
    const post = comment.getRelation('post')!
    this.writer = comment.getRelation('author')!.name
    this.title = post.title
    this.url = `${route('posts.show', { post: post.slug }, false)}#comment-${comment.id}`
  }

  via(_notifiable: Notifiable): string[] {
    return ['mail', 'database']
  }

  toMail(_notifiable: Notifiable): MailMessage {
    return new MailMessage()
      .subject(`New comment on “${this.title}”`)
      .line(`${this.writer} commented on “${this.title}”:`)
      .line(this.comment.body)
      .action('Read the comment', url(this.url))
  }

  /** What the notifications page and the bell show. */
  toArray(_notifiable: Notifiable): Record<string, unknown> {
    return { message: `${this.writer} commented on “${this.title}”`, url: this.url } satisfies NotificationData
  }
}
