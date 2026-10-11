import { inertia } from '@orieljs/framework'
import type { Tag } from '../../Models/Tag'
import { Controller } from './Controller'
import { postSummary } from './HomeController'

export class TagController extends Controller {
  /** The published posts with this tag, newest first. */
  async show(tag: Tag) {
    const posts = await tag.posts().published().with('author:id,name', 'tags:id,name,slug').latest('published_at').paginate(10)

    return inertia('Tags/Show', {
      tag: { name: tag.name, slug: tag.slug },
      posts: posts.items().map(postSummary),
      links: posts.linkCollection(),
    })
  }
}
