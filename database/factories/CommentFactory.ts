import { Factory, fake } from '@orieljs/framework'
import { Comment } from '../../app/Models/Comment'
import { Post } from '../../app/Models/Post'
import { User } from '../../app/Models/User'

export default class CommentFactory extends Factory<Comment> {
  model = Comment

  definition() {
    return {
      post_id: Post.factory(),
      user_id: User.factory(),
      body: fake().paragraph(2),
    }
  }
}
