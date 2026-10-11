import type { Renderable } from '@orieljs/framework'

interface NavLinkProps {
  href: string
  /** Marks the link to the page being shown (aria-current="page", which .nav-link colours). */
  current: boolean
  children?: Renderable
}

/** A link in the admin nav, followed with o:navigate, so moving between admin pages keeps the Live runtime. */
export default function NavLink({ href, current, children }: NavLinkProps) {
  return (
    <a href={href} class="nav-link" aria-current={current ? 'page' : undefined} o:navigate>
      {children}
    </a>
  )
}
