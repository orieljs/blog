import { Command, Event, now } from '@orieljs/framework'
import { PostPublished } from '../../Events/PostPublished'
import { Post } from '../../Models/Post'

/**
 * Announces the posts that went live since the last run: a scheduled post whose date has passed, or one published
 * just now. The scheduler runs it every minute (routes/console.ts).
 */
export class AnnouncePosts extends Command {
  readonly signature = 'posts:announce'
  override description = 'Announce the posts that have gone live'

  async handle(): Promise<number> {
    const posts = await Post.published().whereNull('announced_at').get()

    for (const post of posts) {
      post.announced_at = now()
      await post.save()

      await Event.dispatch(new PostPublished(post))
    }

    const count = posts.count()
    this.info(count === 0 ? 'No posts to announce.' : `Announced ${count} ${count === 1 ? 'post' : 'posts'}.`)
    return 0
  }
}
