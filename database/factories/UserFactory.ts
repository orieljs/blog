import { Factory, Hash, fake, type FactoryParents } from '@orieljs/framework'
import { User } from '../../app/Models/User'

type Attributes = Record<string, unknown>

/** The password every factory-made user has, hashed once. */
let password: string | undefined

export default class UserFactory extends Factory<User> {
  model = User

  definition() {
    return {
      name: fake().name(),
      email: fake().unique().safeEmail(),
      email_verified_at: new Date(),
      password: 'password',
      remember_token: fake().lexify('??????????'),
      is_admin: false,
    }
  }

  /** Indicate that the model's email address should be unverified. */
  unverified() {
    return this.state({ email_verified_at: null })
  }

  /** An admin: Gate.before lets admins do anything, and `can:admin` opens /admin. */
  admin() {
    return this.state({ is_admin: true })
  }

  /** Hashes the default password (the model has no hashed cast). */
  protected override async attributesFor(overrides: Attributes, index: number, parents?: FactoryParents): Promise<Attributes> {
    const attributes = await super.attributesFor(overrides, index, parents)
    if (attributes.password === 'password') attributes.password = password ??= await Hash.make('password')
    return attributes
  }
}
