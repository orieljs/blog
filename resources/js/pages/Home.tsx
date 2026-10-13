import { Head, Link, route, router, type PageProps } from '@orieljs/inertia-react'
import { useState, type FormEvent } from 'react'
import LeadPost from '@/components/LeadPost'
import Paginate from '@/components/Paginate'
import PostRow from '@/components/PostRow'
import SiteLayout from '@/layouts/SiteLayout'

export default function Home({ name, auth, lead, posts, tags, filters }: PageProps<'Home'>) {
  // On the first plain page the newest post is the lead story, so the list starts after it.
  const list = lead === null ? posts.data : posts.data.slice(1)
  const [q, setQ] = useState(filters.q)
  const active = tags.find((tag) => tag.slug === filters.tag)

  // The search keeps the tag being filtered on; picking a tag starts a new list.
  const search = (event: FormEvent) => {
    event.preventDefault()
    router.get(route('home'), { q: q.trim() || undefined, tag: filters.tag || undefined }, { preserveState: true })
  }

  return (
    <SiteLayout>
      <Head title={filters.q ? `Search: ${filters.q}` : active ? active.name : 'Home'} />
      <div className="grid gap-20">
        <section className="grid gap-8">
          <h1 className="sr-only">{name}</h1>
          <p className="max-w-intro text-intro text-body">
            Notes on building web apps the Laravel way, in TypeScript. Each post points at the file in this app that does what it describes.
          </p>
          <form role="search" className="flex flex-wrap items-center gap-3" onSubmit={search}>
            <label htmlFor="q" className="sr-only">
              Search posts
            </label>
            <input id="q" name="q" type="search" className="input w-auto min-w-0 flex-1 sm:w-full sm:max-w-sm sm:flex-none" placeholder="Search posts" value={q} onChange={(event) => setQ(event.target.value)} />
            <button type="submit" className="btn btn-secondary">
              Search
            </button>
          </form>
          <nav aria-label="Filter by tag">
            <ul className="flex flex-wrap gap-3">
              <li>
                <Link href={route('home')} className="tag" aria-current={filters.tag === '' && filters.q === '' ? 'page' : undefined}>
                  All posts
                </Link>
              </li>
              {tags.map((tag) => (
                <li key={tag.slug}>
                  <Link href={route('home', { tag: tag.slug })} className="tag" aria-current={tag.slug === filters.tag ? 'page' : undefined}>
                    {tag.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </section>

        {lead ? <LeadPost post={lead} /> : null}

        {list.length > 0 ? (
          <section aria-label="Posts" className="grid gap-12">
            {list.map((post) => (
              <PostRow key={post.id} post={post} />
            ))}
          </section>
        ) : lead ? null : filters.q ? (
          <p className="grid gap-3 text-body">
            No posts match “{filters.q}”.{' '}
            <Link href={route('home')} className="link">
              Clear the search
            </Link>
          </p>
        ) : filters.tag ? (
          <p className="text-body">No published posts are tagged {active?.name ?? filters.tag} yet.</p>
        ) : (
          <div className="grid justify-items-start gap-5">
            <p className="text-body">Nothing has been published yet.</p>
            {auth.user?.email_verified_at ? (
              <Link href={route('posts.create')} className="btn">
                Write the first post
              </Link>
            ) : null}
          </div>
        )}

        <Paginate links={posts.links} />
      </div>
    </SiteLayout>
  )
}
