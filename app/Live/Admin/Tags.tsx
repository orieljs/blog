import { Component, Pagination, route, Str, WithPagination } from '@orieljs/framework'
import type { ValidationRule } from '@orieljs/framework/contracts'
import { Tag } from '../../Models/Tag'
import Status from '../../../resources/views/components/status'

/**
 * A tag's address is its slug, so two names with one slug ("Live" and "live") can't both exist, and a name with no
 * letter or number has no address at all. `ignore` is the tag being renamed.
 */
function freeSlug(ignore?: number): ValidationRule {
  return {
    async validate(_attribute, value, fail) {
      const slug = Str.slug(String(value))
      if (slug === '') return fail('The name must contain a letter or a number.')
      const taken = await Tag.query()
        .where('slug', slug)
        .when(ignore, (query, id) => query.whereKeyNot(id))
        .exists()
      if (taken) fail('The name has already been taken.')
    },
  }
}

/** /admin/tags: create, rename in place (type over the name and press Enter) and delete. */
export default class Tags extends WithPagination(Component) {
  static override layout = 'components.layouts.admin'
  static override title = 'Tags'

  /** The new tag's name. */
  name = ''
  /** Each listed tag's name field, by tag id. */
  names: Record<string, string> = {}
  /** What the last action did, for the status region: for this response only (a #private field isn't kept). */
  #status = ''

  async create(): Promise<void> {
    this.name = this.name.trim()
    const { name } = await this.validate<{ name: string }>({ name: ['required', 'string', 'max:50', freeSlug()] })
    await Tag.create({ name })

    this.reset('name')
    this.#status = `Created the tag “${name}”.`
  }

  async rename(id: number): Promise<void> {
    const tag = await Tag.findOrFail(id)
    const field = `names.${id}`
    const name = (this.names[id] = (this.names[id] ?? '').trim())
    await this.validate({ [field]: ['required', 'string', 'max:50', freeSlug(tag.id)] }, {}, { [field]: 'name' })
    if (name === tag.name) return

    const previous = tag.name
    tag.name = name
    await tag.save()
    this.#status = `Renamed “${previous}” to “${name}”.`
  }

  async delete(id: number): Promise<void> {
    const tag = await Tag.findOrFail(id)
    const posts = await tag.posts().count()
    // The post_tag rows go with it (the foreign key cascades); the posts stay.
    await tag.delete()

    delete this.names[id]
    this.#status = `Deleted the tag “${tag.name}”.` + (posts === 0 ? '' : ` It was on ${posts} ${posts === 1 ? 'post' : 'posts'}.`)
  }

  async render() {
    let tags = await this.#tags()
    // A delete took the last row off the last page: show the page that is last now, not an empty list.
    if (tags.items().length === 0 && tags.currentPage() > 1) {
      await this.setPage(tags.lastPage())
      tags = await this.#tags()
    }
    // A tag shown for the first time gets its name in its field; one being edited keeps what was typed.
    for (const tag of tags.items()) this.names[tag.id] ??= tag.name

    const nameError = this.errors.first('name')

    return (
      <div class="grid gap-8">
        <h1 class="text-heading font-semibold">Tags</h1>

        <form class="field max-w-xl" o:submit={this.$action(this.create)}>
          <label class="label" for="name">
            New tag
          </label>
          <div class="flex flex-wrap gap-3">
            <input
              class="input min-w-48 flex-1"
              id="name"
              type="text"
              o:model="name"
              value={this.name}
              aria-invalid={nameError === undefined ? undefined : 'true'}
              aria-describedby={nameError === undefined ? undefined : 'name-error'}
            />
            <button type="submit" class="btn">
              Create tag
            </button>
          </div>
          {nameError === undefined ? null : (
            <p class="error" id="name-error">
              {nameError}
            </p>
          )}
        </form>

        <Status message={this.#status} />

        {tags.items().length === 0 ? (
          <p class="text-muted">No tags yet. Create the first one above.</p>
        ) : (
          <ul class="grid gap-3">
            {tags.items().map((tag) => {
              // The field's id; the row's o:key differs, since the Live runtime matches elements by either.
              const id = `tag-name-${tag.id}`
              const error = this.errors.first(`names.${tag.id}`)
              const count = tag.getAttribute<number>('posts_count')
              return (
                <li class="card grid gap-3" o:key={`tag-${tag.id}`}>
                  {/* Type over the name and press Enter: the form submits the rename. */}
                  <form class="flex flex-wrap gap-3" o:submit={this.$action(this.rename, tag.id)}>
                    <label class="sr-only" for={id}>
                      Name of the tag {tag.name}
                    </label>
                    <input
                      class="input min-w-48 flex-1 basis-64"
                      id={id}
                      type="text"
                      o:model={`names.${tag.id}`}
                      value={this.names[tag.id]}
                      aria-invalid={error === undefined ? undefined : 'true'}
                      aria-describedby={error === undefined ? undefined : `${id}-error`}
                    />
                    <button type="submit" class="btn btn-secondary">
                      Rename<span class="sr-only"> the tag {tag.name}</span>
                    </button>
                    <button type="button" class="btn btn-danger" o:click={this.$action(this.delete, tag.id)} o:confirm={`Delete the tag “${tag.name}”? This can’t be undone.`}>
                      Delete<span class="sr-only"> the tag {tag.name}</span>
                    </button>
                  </form>
                  {error === undefined ? null : (
                    <p class="error" id={`${id}-error`}>
                      {error}
                    </p>
                  )}
                  <p class="text-muted">
                    On {count} {count === 1 ? 'post' : 'posts'}, at{' '}
                    <a class="link" href={route('tags.show', { tag: tag.slug }, false)}>
                      /tags/{tag.slug}
                    </a>
                    .
                  </p>
                </li>
              )
            })}
          </ul>
        )}

        <Pagination paginator={tags} class="flex flex-wrap gap-2" />
      </div>
    )
  }

  /** The current page of the list. Not an action: the browser can never call a #private method. */
  #tags() {
    return Tag.query().withCount('posts').orderBy('name').paginate(20)
  }
}
