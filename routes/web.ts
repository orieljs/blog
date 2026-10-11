import { Route } from '@orieljs/framework'
import { CommentController } from '../app/Http/Controllers/CommentController'
import { DashboardController } from '../app/Http/Controllers/DashboardController'
import { HomeController } from '../app/Http/Controllers/HomeController'
import { NotificationController } from '../app/Http/Controllers/NotificationController'
import { PostController } from '../app/Http/Controllers/PostController'
import { TagController } from '../app/Http/Controllers/TagController'

Route.get('/', [HomeController, 'index']).name('home')
// Fixed segments are tried before parameters, so /posts/create (below) is never read as a slug.
Route.get('/posts/{post:slug}', [PostController, 'show']).name('posts.show')
Route.get('/tags/{tag:slug}', [TagController, 'show']).name('tags.show')

Route.middleware(['auth', 'verified']).group(() => {
  Route.get('/dashboard', DashboardController).name('dashboard')

  Route.resource('posts', PostController, { except: ['index', 'show'] })

  Route.post('/posts/{post:slug}/comments', [CommentController, 'store']).name('comments.store')
})

Route.middleware('auth').group(() => {
  Route.delete('/comments/{comment}', [CommentController, 'destroy']).name('comments.destroy')

  Route.get('/notifications', [NotificationController, 'index']).name('notifications.index')
  Route.post('/notifications/read-all', [NotificationController, 'readAll']).name('notifications.read-all')
  // Notification ids are UUIDs (a uuid column on Postgres), so anything else is a 404 before a query.
  Route.get('/notifications/{notification}', [NotificationController, 'show'])
    .where('notification', '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}')
    .name('notifications.show')
})
