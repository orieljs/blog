import { Head, Link, route, type PageProps } from '@orieljs/inertia-react'
import Byline from '@/components/Byline'
import Comments from '@/components/Comments'
import Markdown from '@/components/Markdown'
import TagList from '@/components/TagList'
import Window from '@/components/Window'
import SiteLayout from '@/layouts/SiteLayout'
import { formatDate } from '@/lib/dates'

export default function Show({ post, comments, can, status }: PageProps<'Posts/Show'>) {
  return (
    <SiteLayout>
      <Head title={post.title} />
      <article className="mx-auto grid max-w-[700px] grid-cols-1 gap-8">
        <header className="grid gap-5">
          {post.status === 'draft' ? <p className="text-muted">This is a draft. Readers can't see it yet.</p> : null}
          {post.status === 'scheduled' && post.published_at ? (
            <p className="text-muted">Scheduled for {formatDate(post.published_at)}. Readers can't see it until then.</p>
          ) : null}
          <TagList tags={post.tags} />
          <h1 className="text-display font-semibold">{post.title}</h1>
          <p className="text-intro text-body">{post.excerpt}</p>
          <div className="flex flex-wrap items-center gap-5">
            <Byline author={post.author.name} date={post.published_at} strong />
            {can.update ? (
              <Link href={route('posts.edit', { post: post.id })} className="btn btn-secondary ml-auto">
                Edit post
              </Link>
            ) : null}
          </div>
        </header>
        {post.cover_url ? <Window src={post.cover_url} wide /> : null}
        <Markdown className="article">{post.body}</Markdown>
        <Comments post={post} comments={comments} status={status} />
      </article>
    </SiteLayout>
  )
}
