import { Model, Str, type HasFactory } from '@orieljs/framework'
import type TagFactory from '../../database/factories/TagFactory'
import { Post } from './Post'

export class Tag extends Model {
  declare static factory: HasFactory<TagFactory>

  protected override fillable: string[] = ['name']

  /** The slug follows the name, so a renamed tag gets a new address. */
  static override booted(): void {
    this.saving((tag) => {
      tag.slug = Str.slug(tag.name)
    })
  }

  posts() {
    return this.belongsToMany(Post)
  }
}
