import { inertia, request } from '@orieljs/framework'
import { Post } from '../../Models/Post'
import { Tag } from '../../Models/Tag'
import { Controller } from './Controller'

/**
 * The public shape of a post: lists show it as is, the post page adds its body and status. Load `author` and `tags`
 * first.
 */
export function postSummary(post: Post) {
  return {
    id: post.id,
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    cover_url: post.cover_url,
    published_at: post.published_at,
    author: { name: post.getRelation('author')!.name },
    tags: post.getRelation('tags').map((tag) => ({ name: tag.name, slug: tag.slug })),
  }
}

export class HomeController extends Controller {
  /** The newest published posts. `?q=` searches titles and excerpts; `?tag=` keeps one tag's posts. */
  async index() {
    const q = String(request().query('q', '')).trim()
    const tag = String(request().query('tag', '')).trim()

    const posts = await Post.published()
      .with('author:id,name', 'tags:id,name,slug')
      .when(q, (query, term) => query.where((search) => search.whereLike('title', `%${term}%`).orWhereLike('excerpt', `%${term}%`)))
      .when(tag, (query, slug) => query.whereHas('tags', (tags) => tags.where('slug', slug)))
      .latest('published_at')
      .paginate(10)
    posts.withQueryString()

    const page = posts.through(postSummary)
    // The first page of the plain list opens with the newest post as the lead story; the list then starts after it.
    const lead = page.onFirstPage() && q === '' && tag === '' ? (page.items()[0] ?? null) : null

    return inertia('Home', {
      lead,
      posts: page,
      tags: (await Tag.query().orderBy('name').get()).map((item) => ({ name: item.name, slug: item.slug })),
      filters: { q, tag },
    })
  }
}
