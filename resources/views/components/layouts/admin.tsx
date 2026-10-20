import { config, csrfField, request, route, vite, type Renderable } from '@orieljs/framework'
import type { User } from '../../../../app/Models/User'
import AppearanceScript, { appearanceClass } from '../../partials/appearance'
import AppearanceSwitch from '../appearance-switch'
import NavLink from '../nav-link'

/** The admin pages, in the nav's order. */
const PAGES = [
  { name: 'admin.dashboard', label: 'Overview' },
  { name: 'admin.posts', label: 'Posts' },
  { name: 'admin.comments', label: 'Comments' },
  { name: 'admin.tags', label: 'Tags' },
  { name: 'admin.users', label: 'Users' },
] as const

interface AdminLayoutProps {
  title?: string
  children?: Renderable
}

/**
 * The admin area's document: the Live components under /admin render inside it (each sets `static layout =
 * 'components.layouts.admin'`). Its own Vite entry starts Live; the public pages are Inertia, so moving between the
 * two is a full page load.
 */
export default async function AdminLayout({ title, children }: AdminLayoutProps) {
  const appName = String(config('app.name', 'Oriel'))
  const user = await request().user<User>()

  return (
    <html lang="en" class={appearanceClass()}>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <AppearanceScript />
        <title>{title ? `${title} – Admin – ${appName}` : `Admin – ${appName}`}</title>
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        {vite(['resources/css/app.css', 'resources/js/admin.ts'])}
      </head>
      <body class="min-h-screen antialiased">
        <header>
          <nav aria-label="Admin" class="mx-auto flex w-full max-w-page flex-wrap items-center gap-5 px-5 py-5">
            {PAGES.map((page) => (
              <NavLink href={route(page.name, undefined, false)} current={request().routeIs(page.name)}>
                {page.label}
              </NavLink>
            ))}
            <a href={route('home', undefined, false)} class="nav-link">
              View site
            </a>
            <span class="ml-auto text-muted">{user?.name}</span>
            <AppearanceSwitch icons />
            <form method="post" action={route('logout', undefined, false)}>
              {csrfField()}
              <button type="submit" class="nav-link">
                Log out
              </button>
            </form>
          </nav>
        </header>
        <main class="mx-auto w-full max-w-page px-5 py-20">{children}</main>
      </body>
    </html>
  )
}
