import { abortUnless, inertia, now, redirect, request } from '@orieljs/framework'
import type { Post } from '../../Models/Post'
import { Tag } from '../../Models/Tag'
import type { User } from '../../Models/User'
import { PostRequest, type PostInput } from '../Requests/PostRequest'
import { Controller } from './Controller'
import { postSummary } from './HomeController'

/** What the dashboard says after a save, by the button that was pressed. */
const SAVED: Record<PostInput['action'], string> = { draft: 'Draft saved.', publish: 'Post published.', schedule: 'Post scheduled.' }
/** The same for a post that was live, whose buttons read "Save changes" and "Unpublish". */
const SAVED_LIVE: Record<PostInput['action'], string> = { ...SAVED, draft: 'Post unpublished.', publish: 'Changes saved.' }

export class PostController extends Controller {
  /** A post and its comments. A draft or scheduled post is shown only to someone who may edit it. */
  async show(post: Post) {
    const user = request().user<User>()
    abortUnless(post.status === 'published' || (await user?.can('update', post)), 404)

    await post.load('author:id,name', 'tags:id,name,slug')
    const comments = await post.comments().with('author:id,name').oldest().get()
    // Each comment's post is this one: CommentPolicy reads it instead of querying it again.
    for (const comment of comments.all()) comment.setRelation('post', post)

    return inertia('Posts/Show', {
      post: { ...postSummary(post), body: post.body, status: post.status },
      comments: await Promise.all(
        comments.all().map(async (comment) => ({
          id: comment.id,
          body: comment.body,
          created_at: comment.created_at,
          author: { name: comment.getRelation('author')!.name },
          can: { delete: (await user?.can('delete', comment)) ?? false },
        })),
      ),
      can: { update: (await user?.can('update', post)) ?? false },
      status: request().session().get<string | null>('status', null),
    })
  }

  /** The editor, for a new post. */
  async create() {
    return inertia('Posts/Create', { tags: await this.tags() })
  }

  /** Store a new post, written by the logged-in user. */
  async store() {
    const input = await PostRequest.validate<PostInput>()
    const user = request().user<User>()!

    const post = await user.posts().create({
      title: input.title,
      excerpt: input.excerpt,
      body: input.body,
      cover_path: (await request().file('cover')?.store('covers', 'public')) ?? null,
      published_at: this.publishedAt(input, null),
    })
    await post.tags().sync((input.tags ?? []).map(Number))

    return redirect().route('dashboard').with('status', SAVED[input.action])
  }

  /** The editor, for a post its author (or an admin) may change. */
  async edit(post: Post) {
    await this.authorize('update', post)

    return inertia('Posts/Edit', {
      post: {
        id: post.id,
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt,
        body: post.body,
        status: post.status,
        published_at: post.published_at,
        cover_url: post.cover_url,
        tags: (await post.tags().get()).pluck('id').all(),
      },
      tags: await this.tags(),
    })
  }

  /** Update a post. A new cover replaces the old one, whose file PostObserver deletes. */
  async update(post: Post) {
    await this.authorize('update', post)
    const input = await PostRequest.validate<PostInput>()
    const wasLive = post.status === 'published'

    post.fill({ title: input.title, excerpt: input.excerpt, body: input.body, published_at: this.publishedAt(input, post.published_at) })
    const cover = request().file('cover')
    if (cover) post.cover_path = await cover.store('covers', 'public')
    // A post that goes back to draft, or to a date still to come, is announced again when it goes live.
    if (post.status !== 'published') post.announced_at = null
    await post.save()
    await post.tags().sync((input.tags ?? []).map(Number))

    // Only an admin edits someone else's post (Gate.before): back to the admin's list, where every post is.
    if (post.user_id !== request().user<User>()!.id) {
      return redirect().route('admin.posts').with('status', `Saved “${post.title}”.`)
    }
    return redirect().route('dashboard').with('status', (wasLive ? SAVED_LIVE : SAVED)[input.action])
  }

  /** Delete a post. It is soft-deleted, so an admin can restore it, and its cover is kept until then. */
  async destroy(post: Post) {
    await this.authorize('delete', post)

    await post.delete()

    return redirect().route('dashboard').with('status', 'Post deleted.')
  }

  /** Every tag, for the editor's checkboxes. */
  protected async tags() {
    return (await Tag.query().orderBy('name').get()).all().map((tag) => ({ id: tag.id, name: tag.name }))
  }

  /**
   * When the post goes live: never (a draft), the chosen time, or now. A post that is already live keeps its date,
   * so fixing a typo doesn't move it to the top of the home page.
   */
  protected publishedAt(input: PostInput, current: Date | null): Date | null {
    if (input.action === 'draft') return null
    if (input.action === 'schedule') return new Date(input.publish_at!)
    return current !== null && current <= now() ? current : now()
  }
}
