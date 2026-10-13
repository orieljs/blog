import { Component } from '@orieljs/framework'
import { Comment } from '../../Models/Comment'
import { Post } from '../../Models/Post'
import { User } from '../../Models/User'
import DateTime from '../../../resources/views/components/date-time'

/** One line of recent activity. */
interface Activity {
  at: Date
  text: string
}

/** How many lines of activity the overview shows. */
const RECENT = 8

/** /admin: how much there is, and what happened lately. */
export default class Overview extends Component {
  static override layout = 'components.layouts.admin'
  static override title = 'Overview'

  async render() {
    const counts = [
      { label: 'Published posts', value: await Post.published().count() },
      { label: 'Scheduled posts', value: await Post.scheduled().count() },
      { label: 'Drafts', value: await Post.drafts().count() },
      { label: 'Comments', value: await Comment.query().count() },
      { label: 'Users', value: await User.query().count() },
    ]
    const activity = await recentActivity()

    return (
      <div class="grid gap-8">
        <h1 class="text-heading font-semibold">Overview</h1>
        <dl class="grid grid-cols-2 gap-5 sm:grid-cols-3">
          {counts.map((count) => (
            <div class="card grid gap-1">
              <dt class="text-muted">{count.label}</dt>
              <dd class="text-heading font-semibold">{count.value}</dd>
            </div>
          ))}
        </dl>

        <section class="grid gap-5" aria-labelledby="activity">
          <h2 class="text-heading-sm font-semibold" id="activity">
            Recent activity
          </h2>
          {activity.length === 0 ? (
            <p class="text-muted">Nothing has happened yet. Posts going live and new comments show up here.</p>
          ) : (
            <ul class="grid gap-3">
              {activity.map((item) => (
                <li class="card grid gap-1">
                  <p>{item.text}</p>
                  <p class="text-muted">
                    <DateTime value={item.at} />
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    )
  }
}

/**
 * Posts that went live and comments written, newest first. Scheduled posts aren't news until they go live; hidden
 * comments never are.
 */
async function recentActivity(): Promise<Activity[]> {
  const posts = await Post.published().with('author').latest('published_at').limit(RECENT).get()
  const comments = await Comment.query()
    .with('author', { post: (query) => query.withTrashed() })
    .latest()
    .limit(RECENT)
    .get()

  return [
    ...posts.all().map((post) => ({
      at: post.published_at!,
      text: `“${post.title}” went live, by ${post.getRelation('author')?.name ?? 'a deleted user'}.`,
    })),
    ...comments.all().map((comment) => ({
      at: comment.created_at!,
      text: `${comment.getRelation('author')?.name ?? 'A deleted user'} commented on “${comment.getRelation('post')?.title ?? 'a deleted post'}”.`,
    })),
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, RECENT)
}
