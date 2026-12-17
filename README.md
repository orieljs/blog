# Oriel Blog

A small, complete blog built with [Oriel](https://orieljs.vercel.app), the Laravel-style framework for TypeScript on
Node and Bun. Readers browse, search and filter posts by tag and comment on them; authors write in Markdown with a
preview, add a cover, and save a draft, publish now or schedule a post; a queued notification tells an author about
each new comment (by mail and under the bell), and another when a scheduled post goes live; admins moderate posts,
comments, tags and users in a Live admin area. Each post in the demo data describes one feature and names the file in
this repo that implements it.

The public pages and the author area are React pages served through Inertia; the admin area is Live (server-rendered
components, Oriel's Livewire). Every page comes in light and dark: Light, Dark or System, from the switch in the header
or Settings → Appearance.

| | |
|---|---|
| ![The home page](docs/screenshots/home.png) | ![A post with its comments](docs/screenshots/post.png) |
| ![The editor](docs/screenshots/editor.png) | ![The author's dashboard](docs/screenshots/dashboard.png) |
| ![Notifications](docs/screenshots/notifications.png) | ![The admin's posts](docs/screenshots/admin-posts.png) |
| ![The admin's comments](docs/screenshots/admin-comments.png) | ![The home page on a phone](docs/screenshots/home-mobile.png) |
| ![Logging in](docs/screenshots/login.png) | ![Settings → Appearance](docs/screenshots/appearance.png) |
| ![The home page in light](docs/screenshots/home-light.png) | ![The admin's posts in light](docs/screenshots/admin-posts-light.png) |

## Setup

Requires Node.js 22+ (Bun 1.2+ also runs it). From a clone:

    npm install && npm run setup && npm run dev

and open http://localhost:8000. `npm run setup` creates `.env` (from `.env.example`) if there is none, sets the app
key, **drops every table and re-seeds the database** (SQLite, `database/database.sqlite`), links the public disk and
builds the assets. Run it again whenever you want the demo data back.

`npm run dev` starts four processes together: the server, the queue listener, the scheduler and Vite. The server
restarts when a file it runs changes (`app`, `config`, `routes`, the views, `.env`). Without Vite,
`npm start` serves the built app (`bun oriel serve` on Bun). Mail goes to the log (`storage/logs/oriel.log`), so the
comment and "your post is live" mails, and the kit's verification and password reset links, are in there.

### Demo accounts

Every password is `password`.

| Email | Who |
|---|---|
| `admin@example.com` | the admin (the Admin link in the header, `/admin`), who also wrote the tour post |
| `mira@example.com`, `tomas@example.com`, `priya@example.com` | authors, who also comment on each other's posts |

The seed has 30 posts: live ones, three drafts and three scheduled ones (the first goes live ten minutes after you
seed, so with `npm run dev` running you can watch it appear and its author get told).

### Scripts

| Script | What it does |
|---|---|
| `npm run setup` | `.env`, the key, a fresh seeded database, `storage:link`, the build |
| `npm run dev` | `oriel serve --watch`, `oriel queue:listen`, `oriel schedule:work` and Vite, in one terminal |
| `npm start` | `oriel serve` (build first) |
| `npm run build` | the client and server-rendering bundles |
| `npm run typecheck` | writes the route and page types, then runs `tsc` on the server and the pages |
| `npm test`, `npm run test:bun` | the feature tests on Node, on Bun |
| `npm run test:browser` | the browser stories (Playwright) |

`queue:listen` runs each job in a fresh process, so a change to a job, a listener or a notification applies to the
next one without a restart. In production, run `oriel queue:work`, which loads the code once.

## Tests

    npm test                         # Vitest on Node, SQLite in memory
    npm run test:bun                 # the same suite on Bun
    TEST_DATABASE_URL=postgres://user:password@127.0.0.1:5432/blog_test npm test   # on Postgres

Every route, policy, command and Live component has a feature test in `tests/Feature` that starts from an empty
database (`RefreshDatabase`). With `TEST_DATABASE_URL` the suite runs against that database instead (it must exist; the
test files then run one at a time), and a `mysql://` address does the same on MySQL. `DB_URL` never reaches the tests.

The browser stories in `tests/Browser` serve the app on its own port and SQLite file (`database/browser.sqlite`),
seeded fresh for each run:

    npm run build
    npm run test:browser                        # served on Node
    BROWSER_RUNTIME=bun npm run test:browser    # served on Bun

They write a post with a cover, comment and watch the author's bell, schedule a post and wait for it, moderate as an
admin, and announce a scheduled post. Playwright needs a Chromium (`npx playwright install chromium` once).
`SCREENSHOTS=1 npx playwright test screenshots` re-captures the screenshots above.

CI (`.github/workflows/ci.yml`) runs the suite on Node 22, Node 24 and Bun, on Postgres, and the browser stories
served on Node and on Bun.

## Postgres or MySQL

SQLite needs nothing installed. For Postgres (the `pg` driver is already a dependency), set in `.env`:

    DB_CONNECTION=pgsql
    DB_URL=postgres://user:password@127.0.0.1:5432/blog

For MySQL, `npm install mysql2`, then `DB_CONNECTION=mysql` and a `mysql://` `DB_URL`. Then
`node oriel migrate:fresh --seed`.

## Where each feature lives

| Feature | Files |
|---|---|
| Routes: public pages, the author area (`auth`, `verified`), a resource controller, binding by slug (`{post:slug}`) | `routes/web.ts` |
| The admin's routes: a group with a prefix, a name prefix and `can:admin`, which Live re-checks on every update | `routes/admin.ts` |
| Models, relations, casts, soft deletes (posts; hiding a comment) and the `published()`, `scheduled()`, `drafts()` scopes | `app/Models/Post.ts`, `app/Models/Comment.ts`, `app/Models/Tag.ts`, `app/Models/User.ts` |
| Migrations, factories with states, the seeder and its content | `database/migrations`, `database/factories`, `database/seeders` |
| Search and the tag filter with `when()`, `whereLike()` and `whereHas()`; pagination | `app/Http/Controllers/HomeController.ts`, `app/Http/Controllers/TagController.ts` |
| Create, edit, delete; tags with `sync()`; draft, publish now or schedule; `this.authorize()` | `app/Http/Controllers/PostController.ts` |
| Form requests; the cover rule (`image` reads the bytes, size, dimensions) | `app/Http/Requests/PostRequest.ts`, `app/Http/Requests/CommentRequest.ts` |
| Policies, and `Gate.before` and `Gate.define('admin')` for admins | `app/Policies/PostPolicy.ts`, `app/Policies/CommentPolicy.ts`, `app/Providers/AppServiceProvider.ts` |
| An observer: unique slugs on create, old covers deleted on replace and on force delete | `app/Observers/PostObserver.ts` |
| Uploads on the public disk (`store()`, `storage:link`, the `Storage` facade) | `app/Http/Controllers/PostController.ts`, `app/Models/Post.ts` |
| A queued notification on two channels (mail and database), not sent when authors comment on their own post | `app/Notifications/NewComment.ts`, `app/Http/Controllers/CommentController.ts` |
| Notifications: the list, opening one marks it read, mark all as read | `app/Http/Controllers/NotificationController.ts`, `resources/js/pages/Notifications/Index.tsx` |
| Shared Inertia props: the user, the admin flag, the bell's unread count | `app/Http/Middleware/HandleInertiaRequests.ts`, `resources/js/components/Bell.tsx` |
| Inertia pages typed from their controllers; the editor with its Markdown preview (no raw HTML) | `resources/js/pages`, `resources/js/components/PostForm.tsx`, `resources/js/components/Markdown.tsx` |
| An Artisan command, scheduled every minute with `withoutOverlapping()` | `app/Console/Commands/AnnouncePosts.ts`, `routes/console.ts` |
| An event and a queued listener that sends "your post is live" | `app/Events/PostPublished.ts`, `app/Listeners/SendPostLiveNotification.ts`, `app/Notifications/PostLive.ts` |
| The Live admin: overview, posts (search, status filter, unpublish, delete, restore), comments (hide, restore), tags (rename in place, create, delete), users (grant or revoke admin, never your own) | `app/Live/Admin`, `resources/views/components/layouts/admin.tsx` |
| Live lists with `WithPagination`; deletes confirmed with `o:confirm`; typed actions with `$action()`; status messages for one response, announced again with `o:announce` | `app/Live/Admin/Posts.tsx`, `resources/views/components/status.tsx` |
| Light, dark and System: an `appearance` cookie read before the first paint, in the React pages and the Live admin | `app/Http/Middleware/HandleAppearance.ts`, `resources/js/appearance.ts`, `resources/views/partials/appearance.tsx`, `resources/css/app.css` |
| `/up` checks the database through a `DiagnosingHealth` listener | `app/Listeners/CheckDatabaseHealth.ts` |
| Feature tests: `RefreshDatabase`, `actingAs()`, `assertInertia()`, `Notification.fake()`, `Storage.fake()`, `travelTo()`, `Live.test()` with `assertSeeText()` | `tests/Feature`, `tests/Feature/Admin` |
| Class names scrambled in production builds, in the React pages, the Live admin and the HTML the server sends | `vite.config.ts` |
| Browser stories on Node and Bun, finding elements by role, label and text (so they pass on scrambled builds) | `tests/Browser` |
| `npm run dev` and `npm run setup` | `package.json` |
| CI: three runtimes, Postgres, the browser | `.github/workflows/ci.yml` |

**What this adds to a fresh app:** the first commit (`8af6045`) is the untouched output of `npm create
oriel-app@latest blog -- --inertia=react` (Oriel 0.1.0-alpha.5); the second, "Build the blog" (`274ce36`), is everything
the blog adds, so `git diff 8af6045 274ce36` shows exactly that. The later ones move it to 0.1.0-alpha.6 and its starter
kit's new design, to 0.1.0-alpha.8, where the validated data is typed from the rules, to 0.1.0-alpha.10, which adds
`oriel ide:info` for editors, to 0.1.0-alpha.11, to 0.1.0-alpha.12, which scrambles its class names in production
builds, to 0.1.0-alpha.13, to 0.1.0-alpha.14, which ends the other sessions on a new password, to 0.1.0-alpha.15,
which pins its Oriel packages to that exact version, to 0.1.0-alpha.16, which checks its model writes and relation
names against its tables, to 0.1.0-beta.0, the first beta, which runs its SQLite database in WAL mode, to
0.1.0-beta.1, which sizes its database pool from `DB_POOL_MAX`, to 0.1.0-beta.2, which raises vite and vitest, to
0.1.0-beta.3, whose middleware answer with an `HttpResponse`, to 0.1.0-beta.4, whose file cache locks hold after a
crash, and to 0.1.0-beta.5, whose commands always end.

## Known limitations

- Going between the React pages and `/admin` is a full page load: they are two front ends (Inertia and Live).
- Covers are validated and stored as uploaded; nothing resizes them.
- A deleted tag can't be restored (posts and comments can be).

## License

Apache-2.0; see `LICENSE` and `NOTICE`. The Oriel name and logo are not covered by the license; see `TRADEMARKS.md`
in the `@orieljs/framework` package.
