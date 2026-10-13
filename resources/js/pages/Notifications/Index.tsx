import { Head, route, useForm, type PageProps } from '@orieljs/inertia-react'
import type { FormEvent } from 'react'
import Paginate from '@/components/Paginate'
import Status from '@/components/Status'
import AppLayout from '@/layouts/AppLayout'
import { formatDate } from '@/lib/dates'

export default function Index({ notifications, status, unreadNotifications }: PageProps<'Notifications/Index'>) {
  const form = useForm({})

  const readAll = (event: FormEvent) => {
    event.preventDefault()
    form.post(route('notifications.read-all'), { preserveScroll: true })
  }

  return (
    <AppLayout>
      <Head title="Notifications" />
      <div className="grid gap-8">
        <div className="flex flex-wrap items-center gap-5">
          <h1 className="text-heading font-semibold">Notifications</h1>
          {unreadNotifications > 0 ? (
            <form className="ml-auto" onSubmit={readAll}>
              <button type="submit" className="btn btn-secondary" disabled={form.processing}>
                Mark all as read
              </button>
            </form>
          ) : null}
        </div>
        <Status message={status ?? undefined} />
        {notifications.data.length > 0 ? (
          <ul className="grid gap-3">
            {notifications.data.map((notification) => (
              <li key={notification.id} className="card flex flex-wrap items-baseline gap-x-5 gap-y-1">
                {notification.read_at === null ? (
                  <span className="size-2 shrink-0 self-center rounded-pill bg-accent" aria-hidden="true" />
                ) : null}
                {/* A full page load: the browser follows the redirect to the post and keeps its #comment anchor. */}
                <a href={route('notifications.show', { notification: notification.id })} className={notification.read_at === null ? 'font-medium text-ink no-underline hover:text-accent-hover' : 'text-body no-underline hover:text-ink'}>
                  {notification.message}
                  {notification.read_at === null ? <span className="sr-only"> (unread)</span> : null}
                </a>
                {notification.created_at ? (
                  <time className="ml-auto text-muted" dateTime={notification.created_at}>
                    {formatDate(notification.created_at)}
                  </time>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-body">You're all caught up. New comments on your posts will show up here.</p>
        )}
        <Paginate links={notifications.links} />
      </div>
    </AppLayout>
  )
}
