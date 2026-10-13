import { Component, Pagination, route, WithPagination } from '@orieljs/framework'
import { Comment } from '../../Models/Comment'
import DateTime from '../../../resources/views/components/date-time'
import Status from '../../../resources/views/components/status'

const FILTERS = { visible: 'Visible comments', hidden: 'Hidden comments' }
type Filter = keyof typeof FILTERS

/** /admin/comments: moderation. Hiding a comment soft-deletes it, so it can be restored. */
export default class Comments extends WithPagination(Component) {
  static override layout = 'components.layouts.admin'
  static override title = 'Comments'

  filter: Filter = 'visible'
  /** What the last action did, for the status region: for this response only (a #private field isn't kept). */
  #status = ''

  async updatedFilter(): Promise<void> {
    await this.resetPage()
  }

  async hide(id: number): Promise<void> {
    const comment = await Comment.findOrFail(id)
    await comment.delete()

    this.#status = `Hid the comment by ${await subjectOf(comment)}.`
  }

  async restore(id: number): Promise<void> {
    const comment = await Comment.onlyTrashed().findOrFail(id)
    await comment.restore()

    this.#status = `Restored the comment by ${await subjectOf(comment)}.`
  }

  async render() {
    let comments = await this.#comments()
    // An action took the last row off the last page: show the page that is last now, not an empty list.
    if (comments.items().length === 0 && comments.currentPage() > 1) {
      await this.setPage(comments.lastPage())
      comments = await this.#comments()
    }

    return (
      <div class="grid gap-8">
        <h1 class="text-heading font-semibold">Comments</h1>

        <div class="field max-w-xs">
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

        <Status message={this.#status} />

        {comments.items().length === 0 ? (
          <p class="text-muted">
            {this.filter === 'hidden' ? 'No hidden comments. A comment you hide waits here until you restore it.' : 'No comments yet. Readers comment on published posts.'}
          </p>
        ) : (
          <ul class="grid gap-3">
            {comments.items().map((comment) => {
              const writer = comment.getRelation('author')?.name ?? 'a deleted user'
              const post = comment.getRelation('post')
              const title = post?.title ?? 'a deleted post'
              return (
                <li class="card grid gap-3" o:key={`comment-${comment.id}`}>
                  <p class="text-muted">
                    <span class="font-medium text-ink">{writer}</span> on{' '}
                    {post && !post.trashed() && !comment.trashed() ? (
                      <a class="link" href={`${route('posts.show', { post: post.slug }, false)}#comment-${comment.id}`}>
                        “{title}”
                      </a>
                    ) : (
                      `“${title}”`
                    )}
                    ,{' '}
                    {comment.created_at ? <DateTime value={comment.created_at} /> : null}
                  </p>
                  <p class="whitespace-pre-line text-smoke-text">{comment.body}</p>
                  <div>
                    {comment.trashed() ? (
                      <button type="button" class="btn" o:click={this.$action(this.restore, comment.id)}>
                        Restore<span class="sr-only"> the comment by {writer} on “{title}”</span>
                      </button>
                    ) : (
                      <button type="button" class="btn btn-danger" o:click={this.$action(this.hide, comment.id)} o:confirm="Hide this comment?">
                        Hide comment<span class="sr-only"> by {writer} on “{title}”</span>
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        <Pagination paginator={comments} class="flex flex-wrap gap-2" />
      </div>
    )
  }

  /** The current page of the list. Not an action: the browser can never call a #private method. */
  #comments() {
    return Comment.query()
      // A comment on a deleted post still names the post it was written on.
      .with('author', { post: (query) => query.withTrashed() })
      .when(this.filter === 'hidden', (query) => query.onlyTrashed())
      .latest()
      .orderBy('id', 'desc')
      .paginate(10)
  }
}

/**
 * Who wrote the comment and on which post, so actions on different comments give different messages, and each is
 * announced.
 */
async function subjectOf(comment: Comment): Promise<string> {
  const writer = (await comment.author().first())?.name ?? 'a deleted user'
  // A comment on a deleted post still names the post it was written on.
  const title = (await comment.post().withTrashed().first())?.title ?? 'a deleted post'
  return `${writer} on “${title}”`
}
