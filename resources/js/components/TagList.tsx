import { Link, route } from '@orieljs/inertia-react'

/** A post's tags as pills, each linking to the tag's page. */
export default function TagList({ tags }: { tags: Array<{ name: string; slug: string }> }) {
  if (tags.length === 0) return null
  return (
    <ul className="flex flex-wrap gap-3" aria-label="Tags">
      {tags.map((tag) => (
        <li key={tag.slug}>
          <Link href={route('tags.show', { tag: tag.slug })} className="tag">
            {tag.name}
          </Link>
        </li>
      ))}
    </ul>
  )
}
