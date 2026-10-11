/**
 * The seed posts. Each one is about a feature of this blog and names the file that implements it, so reading the
 * blog is also a tour of its code.
 */
export interface SeedPost {
  title: string
  excerpt: string
  tags: string[]
  /** Where the feature lives in this repository. */
  file: string
}

export const TAGS = ['Routing', 'Database', 'Queues', 'Testing', 'Live', 'Inertia', 'Security', 'Tooling']

/** Newest first. The seeder publishes most of them, schedules three and leaves three as drafts. */
export const POSTS: SeedPost[] = [
  { title: 'A tour of the blog you are reading', excerpt: 'Every page here is a feature you can find in the code: routes, policies, queues, a Live admin and posts that publish themselves.', tags: ['Tooling'], file: 'README.md' },
  { title: 'Routes that read like a table of contents', excerpt: 'Public pages, the author area and the admin each get a group, a prefix and the middleware they need, in a few lines.', tags: ['Routing'], file: 'routes/web.ts' },
  { title: 'Model binding by slug', excerpt: 'Writing {post:slug} in a route hands the controller a Post, or answers 404 before the controller runs.', tags: ['Routing', 'Database'], file: 'routes/web.ts' },
  { title: 'Scopes for drafts, scheduled and published posts', excerpt: 'Three static scopes on the model keep the rules about dates in one place, and every query reads like a sentence.', tags: ['Database'], file: 'app/Models/Post.ts' },
  { title: 'Search with when() and whereLike()', excerpt: 'The search box and the tag filter add their constraints only when the query string asks for them.', tags: ['Database'], file: 'app/Http/Controllers/HomeController.ts' },
  { title: 'Tags with sync()', excerpt: 'A many-to-many relation and one call keep a post’s tags in step with the form, adding and removing as needed.', tags: ['Database'], file: 'app/Models/Post.ts' },
  { title: 'Soft deletes as moderation', excerpt: 'Hiding a comment sets deleted_at. Nothing is lost, and an admin can bring it back with one click.', tags: ['Database', 'Security'], file: 'app/Models/Comment.ts' },
  { title: 'Policies, and Gate.before for admins', excerpt: 'Authors may edit their own posts; admins may edit anything. Two small classes and one line in a provider say so.', tags: ['Security'], file: 'app/Policies/PostPolicy.ts' },
  { title: 'this.authorize() in a controller', excerpt: 'One line at the top of an action turns a policy into a 403 for anyone who shouldn’t be there.', tags: ['Security'], file: 'app/Http/Controllers/PostController.ts' },
  { title: 'Checking an upload by its bytes', excerpt: 'The image rule reads the file instead of trusting its name, so a renamed script never becomes a cover.', tags: ['Security'], file: 'app/Http/Requests/PostRequest.ts' },
  { title: 'Covers on the public disk', excerpt: 'Uploads are stored with store(), served through storage:link, and cleaned up when they are replaced.', tags: ['Tooling'], file: 'app/Observers/PostObserver.ts' },
  { title: 'One notification, two channels', excerpt: 'A new comment sends the author an email and puts a line under the bell, from a single queued class.', tags: ['Queues'], file: 'app/Notifications/NewComment.ts' },
  { title: 'Posts that publish themselves', excerpt: 'A scheduled post goes live when its date passes; a command run every minute tells its author.', tags: ['Queues'], file: 'app/Console/Commands/AnnouncePosts.ts' },
  { title: 'withoutOverlapping() and the cache’s locks', excerpt: 'A slow run of the scheduler never doubles up, because each command holds a lock until it finishes.', tags: ['Queues'], file: 'routes/console.ts' },
  { title: 'An event and a queued listener', excerpt: 'PostPublished says what happened; a listener on the queue decides who hears about it.', tags: ['Queues'], file: 'app/Listeners/SendPostLiveNotification.ts' },
  { title: 'An observer for slugs and old files', excerpt: 'Model events give every new post a unique slug and delete a cover the moment it is replaced.', tags: ['Database'], file: 'app/Observers/PostObserver.ts' },
  { title: 'Inertia pages typed from the controller', excerpt: 'The props a page receives are the ones its controller returns, checked by TypeScript on both sides.', tags: ['Inertia'], file: 'app/Http/Controllers/PostController.ts' },
  { title: 'Shared props: the bell on every page', excerpt: 'The unread count is shared once by middleware and every page can show it without asking.', tags: ['Inertia'], file: 'app/Http/Middleware/HandleInertiaRequests.ts' },
  { title: 'A Markdown preview tab', excerpt: 'Authors write Markdown and see it rendered before they publish, with raw HTML left out.', tags: ['Inertia'], file: 'resources/js/components/PostForm.tsx' },
  { title: 'An admin area in Live', excerpt: 'The admin pages render on the server and update over small requests, with no client code to write.', tags: ['Live'], file: 'app/Live/Admin/Posts.tsx' },
  { title: 'Paging through a Live table', excerpt: 'WithPagination keeps the page in the component, and the Pagination component draws the controls.', tags: ['Live'], file: 'app/Live/Admin/Posts.tsx' },
  { title: 'Renaming a tag in place', excerpt: 'Click a tag’s name, type, press Enter: the admin saves it and the slug follows.', tags: ['Live'], file: 'app/Live/Admin/Tags.tsx' },
  { title: 'Live re-checks can:admin on every update', excerpt: 'An admin who loses the right mid-session gets a 403 on the next click, not a stale page that still works.', tags: ['Live', 'Security'], file: 'routes/admin.ts' },
  { title: 'Feature tests with RefreshDatabase', excerpt: 'Every route, policy and command has a test that starts from an empty database and reads like a story.', tags: ['Testing'], file: 'tests/Feature' },
  { title: 'Faking notifications and storage', excerpt: 'Notification.fake() and Storage.fake() let a test check what would have been sent and stored.', tags: ['Testing'], file: 'tests/Feature' },
  { title: 'Testing Live components with Live.test()', excerpt: 'Set a property, call an action, assert what renders: the admin is tested without a browser.', tags: ['Testing', 'Live'], file: 'tests/Feature/Admin' },
  { title: 'Browser tests for the main stories', excerpt: 'Playwright writes a post with a cover, comments on it and watches the bell, on Node and on Bun.', tags: ['Testing'], file: 'tests/Browser' },
  { title: 'One command to start everything', excerpt: 'npm run dev starts the server, the queue worker, the scheduler and Vite together.', tags: ['Tooling'], file: 'package.json' },
  { title: 'SQLite by default, Postgres in CI', excerpt: 'A fresh clone needs no services; the same tests run against Postgres in continuous integration.', tags: ['Tooling', 'Database'], file: '.github/workflows/ci.yml' },
  { title: 'What the health check checks', excerpt: '/up answers 200 while the database answers, and 500 the moment it doesn’t.', tags: ['Tooling'], file: 'app/Listeners/CheckDatabaseHealth.ts' },
]

/** The Markdown body for a seed post: how it works, a short example and where to look. */
export function bodyFor(post: SeedPost): string {
  const tag = post.tags[0]!
  const example = EXAMPLES[tag] ?? EXAMPLES.Tooling!
  return [
    '## How it works',
    example.text,
    '```ts\n' + example.code + '\n```',
    '## Worth knowing',
    example.points.map((point) => `- ${point}`).join('\n'),
    `Find it in \`${post.file}\`.`,
  ].join('\n\n')
}

const EXAMPLES: Record<string, { text: string; code: string; points: string[] }> = {
  Routing: {
    text: 'Routes are declared once, named, and grouped by the middleware they share. A route parameter with a field binds a model by that field.',
    code: "Route.get('/posts/{post:slug}', [PostController, 'show']).name('posts.show')",
    points: ['A missing post answers 404 before the controller runs.', '`route()` builds the URL from the name, so links survive a change of address.'],
  },
  Database: {
    text: 'Queries start from the model and read top to bottom. Scopes name the rules the rest of the code relies on.',
    code: "const posts = await Post.published().with('author', 'tags').latest('published_at').paginate(10)",
    points: ['Eager loading keeps the page to a handful of queries.', 'The paginator answers in the shape Inertia and the pages expect.'],
  },
  Queues: {
    text: 'Anything slow goes on the queue. The class says it should be queued, and the worker does the rest.',
    code: 'export class NewComment extends Notification implements ShouldQueue {\n  readonly shouldQueue = true\n}',
    points: ['`npm run dev` starts a worker beside the server.', 'A failed job lands in `failed_jobs`, ready for `queue:retry`.'],
  },
  Testing: {
    text: 'Tests boot a fresh application, act as a user and assert on the response, the database or what was sent.',
    code: "(await t.actingAs(author).get('/dashboard')).assertOk().assertInertia((page) => page.component('Dashboard'))",
    points: ['`RefreshDatabase` starts every test from the migrations.', 'Fakes record what would have happened without doing it.'],
  },
  Live: {
    text: 'A Live component is a class with state and actions. It renders on the server; the browser sends the clicks back.',
    code: 'export default class Tags extends Component {\n  editing: number | null = null\n}',
    points: ['Status messages are component state, not session flash.', 'Every update re-runs the page route’s `can:` middleware.'],
  },
  Inertia: {
    text: 'Controllers return a page name and its props. React renders the page, and links and forms stay single-page.',
    code: "return inertia('Posts/Show', { post, comments, can: { update: await user?.can('update', post) } })",
    points: ['Props are typed from the controller’s return value.', 'Validation errors come back as `errors` on the form.'],
  },
  Security: {
    text: 'Authorization lives in policies, and controllers ask before they act. Uploads are checked by what their bytes say.',
    code: "await this.authorize('update', post)",
    points: ['Admins pass every check through `Gate.before`.', 'An SVG or a renamed script is never accepted as an image.'],
  },
  Tooling: {
    text: 'The app starts with one command, keeps its settings in `.env`, and runs on Node and on Bun.',
    code: 'npm run dev',
    points: ['SQLite means a fresh clone needs no services.', 'Mail goes to the log until a mailer is configured.'],
  },
}

/** Comments the seeder spreads over the live posts. */
export const COMMENTS = [
  'This is the part I was missing. Thanks for spelling it out.',
  'Does this work the same way on Postgres? I’m about to switch.',
  'I tried this on Bun last night and it just worked.',
  'Small thing: the second example reads better with a named route.',
  'Exactly how I’d write it in Laravel, which is the point, I suppose.',
  'Would love a follow-up on testing this.',
  'We use the same pattern at work. Good to see it here.',
  'The file pointer at the end is a nice touch.',
  'Clear and short. More of these, please.',
  'I had to read the code to believe it was this small.',
]
