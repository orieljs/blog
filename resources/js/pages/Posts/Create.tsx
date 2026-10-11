import { Head, route, type PageProps } from '@orieljs/inertia-react'
import PostForm from '@/components/PostForm'
import AppLayout from '@/layouts/AppLayout'

export default function Create({ tags }: PageProps<'Posts/Create'>) {
  return (
    <AppLayout>
      <Head title="Write a post" />
      <div className="grid gap-8">
        <h1 className="text-heading font-semibold">Write a post</h1>
        <PostForm url={route('posts.store')} tags={tags} />
      </div>
    </AppLayout>
  )
}
