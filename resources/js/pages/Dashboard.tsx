import { Head, Link, route, router, type PageProps } from '@orieljs/inertia-react'
import Status from '@/components/Status'
import AppLayout from '@/layouts/AppLayout'
import { formatDate, formatDateTime } from '@/lib/dates'

type Row = PageProps<'Dashboard'>['drafts'][number]

/** When a row's post was last touched, or goes live, or went live. */
function when(post: Row): string {
  if (post.status === 'scheduled' && post.published_at) return `Goes live on ${formatDateTime(post.published_at)}`
  if (post.status === 'published' && post.published_at) return `Published on ${formatDate(post.published_at)}`
  return post.updated_at ? `Last edited on ${formatDate(post.updated_at)}` : 'Not saved yet'
}

function Group({ id, title, posts }: { id: string; title: string; posts: Row[] }) {
  if (posts.length === 0) return null

  const destroy = (post: Row) => {
    if (window.confirm(`Delete “${post.title}”?`)) router.delete(route('posts.destroy', { post: post.id }), { preserveScroll: true })
  }

  return (
    <section aria-labelledby={id} className="grid gap-5">
      <h2 id={id} className="text-heading-sm font-semibold">
        {title} <span className="font-normal text-dim">{posts.length}</span>
      </h2>
      <ul className="grid gap-3">
        {posts.map((post) => (
          <li key={post.id} className="card flex flex-wrap items-center gap-x-5 gap-y-2">
            <div className="grid gap-1">
              <Link href={route('posts.show', { post: post.slug })} className="font-medium text-pure-white no-underline hover:text-lilac-mist">
                {post.title}
              </Link>
              <p className="text-dim">{when(post)}</p>
            </div>
            <div className="ml-auto flex items-center gap-5">
              {post.can.update ? (
                <Link href={route('posts.edit', { post: post.id })} className="link">
                  Edit<span className="sr-only"> “{post.title}”</span>
                </Link>
              ) : null}
              {post.can.delete ? (
                <button type="button" className="link" onClick={() => destroy(post)}>
                  Delete<span className="sr-only"> “{post.title}”</span>
                </button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function Dashboard({ drafts, scheduled, published, status }: PageProps<'Dashboard'>) {
  const empty = drafts.length + scheduled.length + published.length === 0

  return (
    <AppLayout>
      <Head title="My posts" />
      <div className="grid gap-12">
        <div className="grid gap-3">
          <h1 className="text-heading font-semibold">My posts</h1>
          <Status message={status ?? undefined} />
        </div>
        {empty ? (
          <div className="grid justify-items-start gap-5">
            <p className="text-ash">You haven't written anything yet.</p>
            <Link href={route('posts.create')} className="btn">
              Write a post
            </Link>
          </div>
        ) : (
          <>
            <Group id="drafts" title="Drafts" posts={drafts} />
            <Group id="scheduled" title="Scheduled" posts={scheduled} />
            <Group id="published" title="Published" posts={published} />
          </>
        )}
      </div>
    </AppLayout>
  )
}
