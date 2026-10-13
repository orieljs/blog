import { Component, DB, Pagination, request, route, WithPagination } from '@orieljs/framework'
import { Post } from '../../Models/Post'
import DateTime from '../../../resources/views/components/date-time'
import Status from '../../../resources/views/components/status'

/** The lists the status filter offers, in the menu's order. */
const FILTERS = { all: 'All posts', published: 'Published', scheduled: 'Scheduled', drafts: 'Drafts', deleted: 'Deleted' }
type Filter = keyof typeof FILTERS

/** What an empty list says, per filter. */
const EMPTY: Record<Filter, string> = {
  all: 'No posts yet. Authors write them from their dashboard.',
  published: 'Nothing is published yet. Authors publish posts from the editor.',
  scheduled: 'Nothing is scheduled. Authors schedule posts from the editor.',
  drafts: 'No drafts. Unpublish a post to turn it back into a draft.',
  deleted: 'Nothing has been deleted. A post you delete waits here until you restore it.',
}

/** /admin/posts: every post, searched by title and filtered by status, ten to a page; unpublish, delete, restore. */
export default class Posts extends WithPagination(Component) {
  static override layout = 'components.layouts.admin'
  static override title = 'Posts'

  search = ''
  filter: Filter = 'all'
  /** What the last action did, for the status region: for this response only (a #private field isn't kept). */
  #status = ''

  /** Coming back from the editor, the status region says what was saved. */
  mount(): void {
    this.#status = request().session().get<string>('status', '')
  }

  /** A new search or filter starts on the first page. */
  async updatedSearch(): Promise<void> {
    await this.resetPage()
  }

  async updatedFilter(): Promise<void> {
    await this.resetPage()
  }

  /** Back to draft. `announced_at` goes too, so the author is told again when it next goes live. */
  async unpublish(id: number): Promise<void> {
    const post = await Post.findOrFail(id)
    post.published_at = null
    post.announced_at = null
    await post.save()

    this.#status = `“${post.title}” is a draft again.`
  }

  /** A soft delete: the post leaves the site and can be restored. */
  async delete(id: number): Promise<void> {
    const post = await Post.findOrFail(id)
    await post.delete()

    this.#status = `“${post.title}” was deleted. Restore it from the deleted posts.`
  }

  async restore(id: number): Promise<void> {
    const post = await Post.onlyTrashed().findOrFail(id)
    await post.restore()

    this.#status = `“${post.title}” was restored.`
  }

  async render() {
    let posts = await this.#posts()
    // An action took the last row off the last page: show the page that is last now, not an empty list.
    if (posts.items().length === 0 && posts.currentPage() > 1) {
      await this.setPage(posts.lastPage())
      posts = await this.#posts()
    }

    return (
      <div class="grid gap-8">
        <h1 class="text-heading font-semibold">Posts</h1>

        <div class="flex flex-wrap items-start gap-5">
          <div class="field min-w-64 flex-1">
            <label class="label" for="search">
              Search titles
            </label>
            <input class="input" id="search" type="search" placeholder="Search posts" o:model-live="search" />
          </div>
          <div class="field">
            <label class="label" for="filter">
              Show
            </label>
            <select class="input" id="filter" o:model-live="filter">
              {Object.entries(FILTERS).map(([value, label]) => (
                <option value={value} selected={value === this.filter}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <Status message={this.#status} />

        {posts.items().length === 0 ? (
          <p class="text-muted">
            {this.search.trim() ? `No posts match “${this.search.trim()}”. Try another word, or clear the search.` : (EMPTY[this.filter] ?? EMPTY.all)}
          </p>
        ) : (
          <ul class="grid gap-3">
            {posts.items().map((post) => (
              <li class="card flex flex-wrap items-center gap-x-5 gap-y-3" o:key={`post-${post.id}`}>
                <div class="grid min-w-0 flex-1 basis-64 gap-1">
                  <p class="font-medium text-ink">
                    {/* The public pages are Inertia: a full page load, so no o:navigate. Admins may open any post. */}
                    {post.trashed() ? post.title : <a class="link" href={route('posts.show', { post: post.slug }, false)}>{post.title}</a>}
                  </p>
                  <p class="text-muted">
                    <Whereabouts post={post} /> by {post.getRelation('author')?.name ?? 'a deleted user'}.
                  </p>
                </div>
                <div class="flex flex-wrap gap-3">
                  {post.trashed() ? (
                    <button type="button" class="btn" o:click={this.$action(this.restore, post.id)}>
                      Restore<span class="sr-only"> “{post.title}”</span>
                    </button>
                  ) : (
                    <>
                      <a class="btn btn-secondary" href={route('posts.edit', { post: post.id }, false)}>
                        Edit<span class="sr-only"> “{post.title}”</span>
                      </a>
                      {post.published_at === null ? null : (
                        <button type="button" class="btn btn-secondary" o:click={this.$action(this.unpublish, post.id)}>
                          Unpublish<span class="sr-only"> “{post.title}”</span>
                        </button>
                      )}
                      <button type="button" class="btn btn-danger" o:click={this.$action(this.delete, post.id)} o:confirm={`Delete “${post.title}”? You can restore it from the deleted posts.`}>
                        Delete<span class="sr-only"> “{post.title}”</span>
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        <Pagination paginator={posts} class="flex flex-wrap gap-2" />
      </div>
    )
  }

  /** The current page of the list. Not an action: the browser can never call a #private method. */
  #posts() {
    return Post.query()
      .with('author')
      .when(this.filter === 'published', (query) => query.published())
      // What goes live next comes first.
      .when(this.filter === 'scheduled', (query) => query.scheduled().oldest('published_at'))
      .when(this.filter === 'drafts', (query) => query.drafts())
      .when(this.filter === 'deleted', (query) => query.onlyTrashed())
      .when(this.search.trim(), (query, search) => query.whereLike('title', `%${search}%`))
      // Newest first by the date that matters: when it goes (or went) live, or for a draft, when it was started.
      .latest(DB.raw('coalesce(published_at, created_at)'))
      .orderBy('id', 'desc')
      .paginate(10)
  }
}

/** Where a post is in its life, with the date that goes with it. */
function Whereabouts({ post }: { post: Post }) {
  if (post.trashed()) return <>Deleted {post.deleted_at ? <DateTime value={post.deleted_at} /> : null}</>
  if (post.published_at === null) return <>Draft</>
  if (post.status === 'scheduled') return <>Scheduled for <DateTime value={post.published_at} /></>
  return <>Published <DateTime value={post.published_at} /></>
}
