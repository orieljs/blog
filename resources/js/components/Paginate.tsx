import { Link } from '@orieljs/inertia-react'

interface PaginationLink {
  url: string | null
  label: string
  active: boolean
}

/** The paginator's links under a list (« Previous, the pages, Next »); nothing when one page holds everything. */
export default function Paginate({ links }: { links: PaginationLink[] }) {
  if (links.length <= 3) return null
  return (
    <nav aria-label="Pages">
      <ul className="flex flex-wrap items-center gap-3">
        {links.map((link, index) => (
          <li key={index}>
            {link.url === null ? (
              <span className="tag text-pewter hover:text-pewter">{link.label}</span>
            ) : (
              <Link href={link.url} className="tag" aria-current={link.active ? 'page' : undefined}>
                {link.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  )
}
