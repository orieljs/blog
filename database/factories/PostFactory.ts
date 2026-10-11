import { Factory, fake } from '@orieljs/framework'
import { Post } from '../../app/Models/Post'
import { User } from '../../app/Models/User'

export default class PostFactory extends Factory<Post> {
  model = Post

  definition() {
    const publishedAt = fake().dateTimeBetween('-60 days', '-1 hours')
    return {
      user_id: User.factory(),
      title: fake().sentence(5).replace(/\.$/, ''),
      excerpt: fake().sentence(16),
      body: fake().paragraphs(4).join('\n\n'),
      cover_path: null,
      published_at: publishedAt,
      // Live posts start announced, so posts:announce only picks up posts that go live later.
      announced_at: publishedAt,
    }
  }

  /** Not published: no date. */
  draft() {
    return this.state({ published_at: null, announced_at: null })
  }

  /** Published at a future date (one to seven days ahead unless given). */
  scheduled(at: Date = fake().dateTimeBetween('+1 days', '+7 days')) {
    return this.state({ published_at: at, announced_at: null })
  }

  /** Live but not announced yet: what a scheduled post becomes when its time comes. */
  unannounced() {
    return this.state({ announced_at: null })
  }
}
