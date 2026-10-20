import { inertia, request } from '@orieljs/framework'
import type { Post } from '../../Models/Post'
import type { User } from '../../Models/User'
import { Controller } from './Controller'

export class DashboardController extends Controller {
  /** "My posts": the user's drafts, scheduled and published posts, each with what the user may do to it. */
  async __invoke() {
    const user = (await request().user<User>())!
    const rows = (posts: Post[]) =>
      Promise.all(
        posts.map(async (post) => ({
          id: post.id,
          title: post.title,
          slug: post.slug,
          status: post.status,
          published_at: post.published_at,
          updated_at: post.updated_at,
          can: { update: await user.can('update', post), delete: await user.can('delete', post) },
        })),
      )

    return inertia('Dashboard', {
      drafts: await rows((await user.posts().drafts().latest('updated_at').get()).all()),
      scheduled: await rows((await user.posts().scheduled().oldest('published_at').get()).all()),
      published: await rows((await user.posts().published().latest('published_at').get()).all()),
      status: request().session().get<string | null>('status', null),
    })
  }
}
