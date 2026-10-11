import { Gate, ServiceProvider } from '@orieljs/framework'
import { Post } from '../Models/Post'
import type { User } from '../Models/User'
import { PostObserver } from '../Observers/PostObserver'

export class AppServiceProvider extends ServiceProvider {
  override register(): void {}

  override boot(): void {
    // Admins may do anything; for everyone else, undefined lets the policy decide.
    Gate.before((user) => ((user as User).is_admin ? true : undefined))
    Gate.define('admin', (user) => (user as User).is_admin)

    Post.observe(PostObserver)
  }
}
