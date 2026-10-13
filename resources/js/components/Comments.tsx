import { Link, route, router, useForm, usePage, type PageProps } from '@orieljs/inertia-react'
import type { FormEvent } from 'react'
import InputError from '@/components/InputError'
import Status from '@/components/Status'
import { formatDate } from '@/lib/dates'

type Comment = PageProps<'Posts/Show'>['comments'][number]

/**
 * The comments under a post: the count as the heading, each comment a Graphite group, then the form or a prompt. The
 * page's status region ("Comment posted.", "Comment deleted.") sits by the button, where the reader is looking.
 */
export default function Comments({ post, comments, status }: { post: { slug: string }; comments: Comment[]; status: string | null }) {
  const { auth } = usePage().props
  const form = useForm({ body: '' })
  const count = comments.length

  const submit = (event: FormEvent) => {
    event.preventDefault()
    form.post(route('comments.store', { post: post.slug }), { preserveScroll: true, onSuccess: () => form.reset('body') })
  }

  const destroy = (comment: Comment) => {
    if (window.confirm('Delete this comment?')) router.delete(route('comments.destroy', { comment: comment.id }), { preserveScroll: true })
  }

  return (
    <section aria-labelledby="comments" className="mt-12 grid gap-6">
      <h2 id="comments" className="text-heading-sm font-semibold">
        {count === 0 ? 'Comments' : count === 1 ? '1 comment' : `${count} comments`}
      </h2>
      {count > 0 ? (
        <ol className="grid gap-3">
          {comments.map((comment) => (
            <li key={comment.id} id={`comment-${comment.id}`} className="card grid gap-2">
              <p className="flex flex-wrap items-baseline gap-3">
                <span className="font-medium text-ink">{comment.author.name}</span>
                {comment.created_at ? (
                  <time className="text-muted" dateTime={comment.created_at}>
                    {formatDate(comment.created_at)}
                  </time>
                ) : null}
                {comment.can.delete ? (
                  <button type="button" className="link ml-auto" onClick={() => destroy(comment)}>
                    Delete<span className="sr-only"> the comment by {comment.author.name}</span>
                  </button>
                ) : null}
              </p>
              <p className="whitespace-pre-line text-smoke-text">{comment.body}</p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-body">No comments yet.</p>
      )}
      {auth.user === null ? (
        <p className="text-body">
          <Link href={route('login')} className="link">
            Log in
          </Link>{' '}
          to join the conversation.
        </p>
      ) : auth.user.email_verified_at === null ? (
        <>
          <p className="text-body">
            <Link href={route('verification.notice')} className="link">
              Verify your email address
            </Link>{' '}
            to comment.
          </p>
          {/* They may still delete a comment they wrote before. */}
          <Status message={status ?? undefined} />
        </>
      ) : (
        <form className="grid gap-3" onSubmit={submit}>
          <label htmlFor="body" className="label">
            Add a comment
          </label>
          <textarea
            id="body"
            name="body"
            rows={4}
            className="textarea"
            placeholder="Say something kind and useful"
            value={form.data.body}
            onChange={(event) => form.setData('body', event.target.value)}
            aria-invalid={form.errors.body ? true : undefined}
            aria-describedby={form.errors.body ? 'body-error' : undefined}
          />
          <InputError id="body-error" message={form.errors.body} />
          <div className="flex items-center gap-5">
            <button type="submit" className="btn" disabled={form.processing}>
              Post comment
            </button>
            <Status message={status ?? undefined} />
          </div>
        </form>
      )}
    </section>
  )
}
