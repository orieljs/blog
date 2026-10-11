import { Factory, fake } from '@orieljs/framework'
import { Tag } from '../../app/Models/Tag'

export default class TagFactory extends Factory<Tag> {
  model = Tag

  definition() {
    return {
      name: fake().unique().word(),
    }
  }
}
