import { Component, Pagination, request, WithPagination } from '@orieljs/framework'
import { User } from '../../Models/User'
import Status from '../../../resources/views/components/status'

/** /admin/users: who may use the admin. Nobody changes their own flag, so the last admin can't lock everyone out. */
export default class Users extends WithPagination(Component) {
  static override layout = 'components.layouts.admin'
  static override title = 'Users'

  /** What the last action did, for the status region: for this response only (a #private field isn't kept). */
  #status = ''

  async grantAdmin(id: number): Promise<void> {
    await this.#setAdmin(id, true)
  }

  async revokeAdmin(id: number): Promise<void> {
    await this.#setAdmin(id, false)
  }

  async render() {
    const you = await request().user<User>()
    const users = await User.query().withCount('posts').orderBy('name').orderBy('id').paginate(20)

    return (
      <div class="grid gap-8">
        <h1 class="text-heading font-semibold">Users</h1>

        <Status message={this.#status} />

        <ul class="grid gap-3">
          {users.items().map((user) => {
            const posts = user.getAttribute<number>('posts_count')
            return (
              <li class="card flex flex-wrap items-center gap-x-5 gap-y-3" o:key={`user-${user.id}`}>
                <div class="grid min-w-0 flex-1 basis-64 gap-1">
                  <p class="font-medium text-ink">
                    {user.name}
                    {user.is_admin ? (
                      <>
                        {' '}
                        <span class="ml-3 text-accent">Admin</span>
                      </>
                    ) : null}
                  </p>
                  <p class="text-muted">
                    {user.email}, {posts} {posts === 1 ? 'post' : 'posts'}
                  </p>
                </div>
                {user.id === you?.id ? (
                  <p class="text-muted">This is you.</p>
                ) : user.is_admin ? (
                  <button type="button" class="btn btn-danger" o:click={this.$action(this.revokeAdmin, user.id)} o:confirm={`Remove ${user.name}’s admin rights?`}>
                    Revoke admin<span class="sr-only"> from {user.name}</span>
                  </button>
                ) : (
                  <button type="button" class="btn btn-secondary" o:click={this.$action(this.grantAdmin, user.id)}>
                    Make admin<span class="sr-only"> {user.name}</span>
                  </button>
                )}
              </li>
            )
          })}
        </ul>

        <Pagination paginator={users} class="flex flex-wrap gap-2" />
      </div>
    )
  }

  /** Not an action: the browser can call grantAdmin and revokeAdmin, but never a #private method. */
  async #setAdmin(id: number, isAdmin: boolean): Promise<void> {
    const user = await User.findOrFail(id)
    if (user.id === (await request().user<User>())?.id) {
      this.#status = 'You can’t change your own admin rights.'
      return
    }
    user.is_admin = isAdmin
    await user.save()

    this.#status = isAdmin ? `${user.name} is an admin now.` : `${user.name} is no longer an admin.`
  }
}
