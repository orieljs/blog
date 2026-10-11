import type { Post } from '../Models/Post'

/** A post has gone live and is being announced (posts:announce fires it once per post). */
export class PostPublished {
  constructor(readonly post: Post) {}
}
