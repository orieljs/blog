import { Head, type PageProps } from '@orieljs/inertia-react'
import Paginate from '@/components/Paginate'
import PostRow from '@/components/PostRow'
import SiteLayout from '@/layouts/SiteLayout'

export default function Show({ tag, posts, links }: PageProps<'Tags/Show'>) {
  return (
    <SiteLayout>
      <Head title={tag.name} />
      <div className="grid gap-20">
        <section className="grid gap-3">
          <h1 className="text-heading-sm font-semibold">Posts tagged {tag.name}</h1>
        </section>
        {posts.length > 0 ? (
          <section aria-label="Posts" className="grid gap-12">
            {posts.map((post) => (
              <PostRow key={post.id} post={post} />
            ))}
          </section>
        ) : (
          <p className="text-ash">No published posts are tagged {tag.name} yet.</p>
        )}
        <Paginate links={links} />
      </div>
    </SiteLayout>
  )
}
