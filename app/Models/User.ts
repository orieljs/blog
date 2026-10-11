import { AuthenticatableModel, Authorizable, HasApiTokens, Model, Notifiable, type CastDefinition, type HasFactory } from '@orieljs/framework'
import type UserFactory from '../../database/factories/UserFactory'
import { Comment } from './Comment'
import { Post } from './Post'

export class User extends HasApiTokens(Notifiable(Authorizable(AuthenticatableModel(Model)))) {
  declare static factory: HasFactory<UserFactory>

  protected override fillable: string[] = ['name', 'email', 'password']
  protected override hidden: string[] = ['password', 'remember_token']
  protected override casts: Readonly<Record<string, CastDefinition>> = { email_verified_at: 'datetime', is_admin: 'boolean' }

  /** The posts this user wrote. */
  posts() {
    return this.hasMany(Post)
  }

  /** The comments this user wrote. */
  comments() {
    return this.hasMany(Comment)
  }
}
