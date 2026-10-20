import { back, inertia, redirect, request } from '@orieljs/framework'
import type { User } from '../../Models/User'
import { Controller } from './Controller'

export class NotificationController extends Controller {
  /** The user's notifications, newest first: what each says, where it leads and whether it has been read. */
  async index() {
    const user = (await request().user<User>())!
    const notifications = await user.notifications().paginate(15)

    return inertia('Notifications/Index', {
      notifications: notifications.through((notification) => ({
        id: notification.id,
        // Every notification stores NotificationData: one sentence, and where it leads.
        message: String(notification.data.message),
        read_at: notification.read_at,
        created_at: notification.created_at,
      })),
      status: request().session().get<string | null>('status', null),
    })
  }

  /**
   * Open a notification: mark it read and go where it leads. Only the user's own are found; others are a 404. Ids are
   * stored in lower case; Postgres's uuid column ignores case but SQLite's text doesn't, so the id is lowered first.
   */
  async show(id: string) {
    const user = (await request().user<User>())!
    const notification = await user.notifications().findOrFail(id.toLowerCase())
    await notification.markAsRead()

    return redirect(String(notification.data.url))
  }

  /** Mark every unread notification as read, in one query. */
  async readAll() {
    const user = (await request().user<User>())!
    await user.unreadNotifications().update({ read_at: new Date() })

    return back().with('status', 'All notifications marked as read.')
  }
}
