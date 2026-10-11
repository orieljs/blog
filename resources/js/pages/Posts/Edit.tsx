import { Head, Link, route, type PageProps } from '@orieljs/inertia-react'
import PostForm from '@/components/PostForm'
import AppLayout from '@/layouts/AppLayout'

export default function Edit({ post, tags }: PageProps<'Posts/Edit'>) {
  return (
    <AppLayout>
      <Head title={`Edit: ${post.title}`} />
      <div className="grid gap-8">
        <div className="flex flex-wrap items-center gap-5">
          <h1 className="text-heading font-semibold">Edit post</h1>
          <Link href={route('posts.show', { post: post.slug })} className="link ml-auto">
            {post.status === 'published' ? 'View post' : 'Preview post'}
          </Link>
        </div>
        <PostForm url={route('posts.update', { post: post.id })} tags={tags} post={post} />
      </div>
    </AppLayout>
  )
}
