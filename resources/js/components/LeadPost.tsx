import { Link, route } from '@orieljs/inertia-react'
import Byline from '@/components/Byline'
import type { PostSummary } from '@/components/PostRow'
import TagList from '@/components/TagList'
import Window from '@/components/Window'

/** The newest post at the top of the home page: a 320px window beside its tags, title, excerpt and byline. */
export default function LeadPost({ post }: { post: PostSummary }) {
  return (
    <article className="grid items-center gap-10 sm:grid-cols-[minmax(0,320px)_1fr]">
      <Link href={route('posts.show', { post: post.slug })} className="block max-w-[320px]" tabIndex={-1} aria-hidden="true">
        <Window src={post.cover_url} />
      </Link>
      <div className="grid gap-5">
        <TagList tags={post.tags} />
        <h2 className="text-heading-lg font-semibold">
          <Link href={route('posts.show', { post: post.slug })} className="text-ink no-underline hover:text-accent-hover">
            {post.title}
          </Link>
        </h2>
        <p className="text-intro text-body">{post.excerpt}</p>
        <Byline author={post.author.name} date={post.published_at} strong />
      </div>
    </article>
  )
}
