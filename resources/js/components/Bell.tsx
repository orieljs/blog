import { isCurrentRoute, Link, route } from '@orieljs/inertia-react'

/** The bell: a link to /notifications with the unread count, which a screen reader hears in the link's name. */
export default function Bell({ count }: { count: number }) {
  return (
    <Link
      href={route('notifications.index')}
      className="nav-link flex items-center gap-2"
      aria-label={count === 0 ? 'Notifications' : `Notifications, ${count} unread`}
      aria-current={isCurrentRoute('notifications.index') ? 'page' : undefined}
    >
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </svg>
      {count > 0 ? (
        <span className="count" aria-hidden="true">
          {count}
        </span>
      ) : null}
    </Link>
  )
}
