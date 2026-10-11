import { Route } from '@orieljs/framework'
import Comments from '../app/Live/Admin/Comments'
import Overview from '../app/Live/Admin/Overview'
import Posts from '../app/Live/Admin/Posts'
import Tags from '../app/Live/Admin/Tags'
import Users from '../app/Live/Admin/Users'

// The admin area is Live. Live re-runs `can:admin` on every update, so a user who loses the right gets a 403 on
// their next click.
Route.middleware(['auth', 'can:admin'])
  .prefix('admin')
  .name('admin.')
  .group(() => {
    Route.get('/', Overview).name('dashboard')
    Route.get('/posts', Posts).name('posts')
    Route.get('/comments', Comments).name('comments')
    Route.get('/tags', Tags).name('tags')
    Route.get('/users', Users).name('users')
  })
