import { isCurrentRoute, Link, route, usePage } from '@orieljs/inertia-react'
import AppearanceSwitch from '@/components/AppearanceSwitch'
import Bell from '@/components/Bell'
import NavLink from '@/components/NavLink'

/** The header of every page: the blog's name, then what the visitor can do, with the Light / Dark / System switch. */
export default function SiteHeader() {
  const { name, auth, unreadNotifications } = usePage().props

  return (
    <header className="mx-auto flex w-full max-w-page flex-wrap items-center gap-x-5 gap-y-3 px-5 py-5">
      <Link href={route('home')} className="flex items-center gap-3 whitespace-nowrap text-ink no-underline">
        <img src="/favicon.svg" alt="" width={28} height={30} />
        <span className="text-subheading font-light">{name}</span>
      </Link>
      <nav aria-label="Main" className="ml-auto flex flex-wrap items-center gap-x-5 gap-y-3">
        {auth.user ? (
          <>
            <NavLink href={route('dashboard')} className="nav-link" current={isCurrentRoute('dashboard') && 'page'}>
              Dashboard
            </NavLink>
            {/* The admin is Live, a separate document: a full page load, so a plain link. */}
            {auth.user.is_admin ? (
              <a href={route('admin.dashboard')} className="nav-link">
                Admin
              </a>
            ) : null}
            <NavLink href={route('profile.edit')} className="nav-link" current={isCurrentRoute('profile.edit', 'password.edit', 'appearance.edit') && 'true'}>
              Settings
            </NavLink>
            <Link href={route('logout')} method="post" as="button" className="nav-link">
              Log out
            </Link>
            <AppearanceSwitch icons />
            <Bell count={unreadNotifications} />
            <Link href={route('posts.create')} className="btn whitespace-nowrap" aria-current={isCurrentRoute('posts.create') ? 'page' : undefined}>
              Write a post
            </Link>
          </>
        ) : (
          <>
            <AppearanceSwitch icons />
            <NavLink href={route('login')} className="nav-link" current={isCurrentRoute('login') && 'page'}>
              Log in
            </NavLink>
            <Link href={route('register')} className="btn whitespace-nowrap">
              Register
            </Link>
          </>
        )}
      </nav>
    </header>
  )
}
