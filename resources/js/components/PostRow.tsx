import { Link, route, type PageProps } from '@orieljs/inertia-react'
import Byline from '@/components/Byline'
import Window from '@/components/Window'

/** A post in a list (the home page and a tag's page), as HomeController's postSummary() shapes it. */
export type PostSummary = PageProps<'Home'>['posts']['data'][number]

/** A row of a list: a small window, then the title, the excerpt and the byline. */
export default function PostRow({ post }: { post: PostSummary }) {
  return (
    <article className="grid grid-cols-[72px_1fr] items-start gap-6 sm:grid-cols-[112px_1fr]">
      <Link href={route('posts.show', { post: post.slug })} tabIndex={-1} aria-hidden="true">
        <Window src={post.cover_url} />
      </Link>
      <div className="grid gap-2">
        <h2 className="text-heading-sm font-semibold">
          <Link href={route('posts.show', { post: post.slug })} className="text-ink no-underline hover:text-accent-hover">
            {post.title}
          </Link>
        </h2>
        <p className="text-smoke-text">{post.excerpt}</p>
        <Byline author={post.author.name} date={post.published_at} />
      </div>
    </article>
  )
}
