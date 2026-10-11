import { back, inertia, redirect, request } from '@orieljs/framework'
import type { User } from '../../Models/User'
import { Controller } from './Controller'

export class NotificationController extends Controller {
  /** The user's notifications, newest first: what each says, where it leads and whether it has been read. */
  async index() {
    const notifications = await request().user<User>()!.notifications().paginate(15)

    return inertia('Notifications/Index', {
      notifications: notifications.items().map((notification) => ({
        id: notification.id,
        // Every notification stores NotificationData: one sentence, and where it leads.
        message: String(notification.data.message),
        read_at: notification.read_at,
        created_at: notification.created_at,
      })),
      links: notifications.linkCollection(),
      status: request().session().get<string | null>('status', null),
    })
  }

  /** Open a notification: mark it read and go where it leads. Only the user's own are found; others are a 404. */
  async show(id: string) {
    const notification = await request().user<User>()!.notifications().findOrFail(id)
    await notification.markAsRead()

    return redirect(String(notification.data.url))
  }

  /** Mark every unread notification as read, in one query. */
  async readAll() {
    await request().user<User>()!.unreadNotifications().update({ read_at: new Date() })

    return back().with('status', 'All notifications marked as read.')
  }
}
