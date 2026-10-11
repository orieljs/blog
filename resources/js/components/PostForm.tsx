import { useForm } from '@orieljs/inertia-react'
import { useEffect, useState } from 'react'
import Field from '@/components/Field'
import InputError from '@/components/InputError'
import Markdown from '@/components/Markdown'
import Window from '@/components/Window'
import { toLocalInput } from '@/lib/dates'

type Action = 'draft' | 'publish' | 'schedule'

/** The fields in the order PostRequest checks them: after a failed save, the first one with a message takes focus. */
const FIELDS = ['title', 'excerpt', 'body', 'tags', 'cover', 'publish_at'] as const

/** The post being edited, as PostController@edit shapes it; absent for a new post. */
export interface EditablePost {
  id: number
  title: string
  slug: string
  excerpt: string
  body: string
  status: 'draft' | 'scheduled' | 'published'
  published_at: string | null
  cover_url: string | null
  tags: number[]
}

interface PostFormProps {
  /** Where the form goes: posts.store, or posts.update for an edit. */
  url: string
  tags: Array<{ id: number; name: string }>
  post?: EditablePost
}

interface PostFormData {
  title: string
  excerpt: string
  body: string
  tags: number[]
  cover: File | null
  publish_at: string
}

/**
 * The editor: title, excerpt, the Markdown body with Write and Preview tabs, tags and a cover, then what to do with
 * the post. Files go up as multipart; an edit is a POST with `_method: 'put'`, as Laravel expects for uploads.
 */
export default function PostForm({ url, tags, post }: PostFormProps) {
  const form = useForm<PostFormData>({
    title: post?.title ?? '',
    excerpt: post?.excerpt ?? '',
    body: post?.body ?? '',
    tags: post?.tags ?? [],
    cover: null,
    publish_at: post?.status === 'scheduled' && post.published_at ? toLocalInput(post.published_at) : '',
  })
  const [tab, setTab] = useState<'write' | 'preview'>('write')
  const [scheduling, setScheduling] = useState(post?.status === 'scheduled')
  const [chosen, setChosen] = useState<string | null>(null)
  // The field to focus after a failed save: a new object each time, so the same field can take focus again.
  const [invalid, setInvalid] = useState<{ id: string } | null>(null)

  // The chosen file, shown in the window until the form is sent.
  useEffect(() => {
    if (form.data.cover === null) return setChosen(null)
    const url = URL.createObjectURL(form.data.cover)
    setChosen(url)
    return () => URL.revokeObjectURL(url)
  }, [form.data.cover])

  // Run after the render that shows the messages (and the Write tab), so the field can take focus and is read
  // together with its message.
  useEffect(() => {
    if (invalid) document.getElementById(invalid.id)?.focus()
  }, [invalid])

  // Each action is its own button, and none is the form's default: Enter in a field never publishes a post.
  const save = (action: Action) => {
    form.transform((data) => ({
      ...data,
      action,
      // The browser's local time, sent as UTC.
      publish_at: action === 'schedule' && data.publish_at ? new Date(data.publish_at).toISOString() : undefined,
      ...(post ? { _method: 'put' } : {}),
    }))
    form.post(url, {
      forceFormData: true,
      // A failed save stays where it is and focuses the first field with a message; a successful one lands on
      // another page, which opens at its top.
      preserveScroll: 'errors',
      onError: (errors) => {
        const keys = Object.keys(errors)
        const field = FIELDS.find((name) => keys.some((key) => key === name || key.startsWith(`${name}.`)))
        if (field === undefined) return
        if (field === 'body') setTab('write')
        setInvalid({ id: field === 'tags' ? `tag-${tags[0]?.id}` : field })
      },
    })
  }

  const toggleTag = (id: number, checked: boolean) =>
    form.setData('tags', checked ? [...form.data.tags, id] : form.data.tags.filter((tag) => tag !== id))

  // Each tag is validated on its own, so a bad one's message comes back as tags.0, tags.1, …
  const tagsError = form.errors.tags ?? Object.entries(form.errors).find(([key]) => /^tags\.\d+$/.test(key))?.[1]

  const live = post?.status === 'published'

  return (
    <form className="grid gap-8" onSubmit={(event) => event.preventDefault()}>
      <Field id="title" label="Title" required value={form.data.title} onChange={(event) => form.setData('title', event.target.value)} error={form.errors.title} />

      <div className="field">
        <label className="label" htmlFor="excerpt">
          Excerpt
        </label>
        <textarea
          id="excerpt"
          name="excerpt"
          rows={3}
          className="textarea"
          placeholder="One or two sentences for the lists"
          required
          value={form.data.excerpt}
          onChange={(event) => form.setData('excerpt', event.target.value)}
          aria-invalid={form.errors.excerpt ? true : undefined}
          aria-describedby={form.errors.excerpt ? 'excerpt-error' : undefined}
        />
        <InputError id="excerpt-error" message={form.errors.excerpt} />
      </div>

      <div className="field">
        <div className="flex flex-wrap items-center gap-5">
          <label className="label" htmlFor="body">
            Body (Markdown)
          </label>
          <div role="tablist" aria-label="Body" className="ml-auto flex gap-3">
            {(['write', 'preview'] as const).map((name) => (
              <button
                key={name}
                type="button"
                role="tab"
                id={`${name}-tab`}
                aria-controls={`${name}-panel`}
                aria-selected={tab === name}
                className="tag aria-selected:bg-twilight-violet aria-selected:text-glow-violet"
                onClick={() => setTab(name)}
              >
                {name === 'write' ? 'Write' : 'Preview'}
              </button>
            ))}
          </div>
        </div>
        <div role="tabpanel" id="write-panel" aria-labelledby="write-tab" hidden={tab !== 'write'}>
          <textarea
            id="body"
            name="body"
            rows={16}
            className="textarea font-mono"
            required
            value={form.data.body}
            onChange={(event) => form.setData('body', event.target.value)}
            aria-invalid={form.errors.body ? true : undefined}
            aria-describedby={form.errors.body ? 'body-error' : undefined}
          />
        </div>
        <div role="tabpanel" id="preview-panel" aria-labelledby="preview-tab" hidden={tab !== 'preview'} className="min-w-0 rounded-list bg-carbon px-6 py-5">
          {form.data.body.trim() ? <Markdown className="article">{form.data.body}</Markdown> : <p className="text-dim">Nothing to preview yet.</p>}
        </div>
        <InputError id="body-error" message={form.errors.body} />
      </div>

      <fieldset className="grid gap-3">
        <legend className="label mb-2">Tags</legend>
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          {tags.map((tag) => (
            <label key={tag.id} className="flex items-center gap-2 text-ash">
              <input
                type="checkbox"
                id={`tag-${tag.id}`}
                className="size-4 accent-glow-violet"
                checked={form.data.tags.includes(tag.id)}
                onChange={(event) => toggleTag(tag.id, event.target.checked)}
                aria-invalid={tagsError ? true : undefined}
                aria-describedby={tagsError ? 'tags-error' : undefined}
              />
              {tag.name}
            </label>
          ))}
        </div>
        <InputError id="tags-error" message={tagsError} />
      </fieldset>

      <div className="grid items-start gap-6 sm:grid-cols-[112px_1fr]">
        <Window src={chosen ?? post?.cover_url ?? null} className="max-w-[112px]" />
        <div className="field">
          <label className="label" htmlFor="cover">
            Cover image
          </label>
          <p id="cover-hint" className="text-dim">
            A JPEG, PNG or WebP, at least 800 × 400 pixels and up to 2 MB.
          </p>
          <input
            id="cover"
            name="cover"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="text-ash file:mr-4 file:cursor-pointer file:rounded-pill file:border-0 file:bg-twilight-violet file:px-5 file:py-2 file:font-medium file:text-glow-violet"
            onChange={(event) => form.setData('cover', event.target.files?.[0] ?? null)}
            aria-invalid={form.errors.cover ? true : undefined}
            aria-describedby={form.errors.cover ? 'cover-hint cover-error' : 'cover-hint'}
          />
          <InputError id="cover-error" message={form.errors.cover} />
        </div>
      </div>

      <div className="grid gap-5">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn" disabled={form.processing} onClick={() => save('publish')}>
            {live ? 'Save changes' : 'Publish now'}
          </button>
          <button type="button" className="btn btn-secondary" disabled={form.processing} onClick={() => save('draft')}>
            {live ? 'Unpublish' : 'Save draft'}
          </button>
          {scheduling ? null : (
            <button type="button" className="btn btn-secondary" onClick={() => setScheduling(true)}>
              Schedule for…
            </button>
          )}
        </div>
        {scheduling ? (
          <div className="flex flex-wrap items-end gap-3">
            <div className="field">
              <label className="label" htmlFor="publish_at">
                Publish on
              </label>
              <input
                id="publish_at"
                name="publish_at"
                type="datetime-local"
                step="1"
                className="input"
                value={form.data.publish_at}
                onChange={(event) => form.setData('publish_at', event.target.value)}
                aria-invalid={form.errors.publish_at ? true : undefined}
                aria-describedby={form.errors.publish_at ? 'publish_at-error' : undefined}
              />
            </div>
            <button type="button" className="btn" disabled={form.processing} onClick={() => save('schedule')}>
              Schedule
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setScheduling(false)}>
              Cancel
            </button>
          </div>
        ) : null}
        <InputError id="publish_at-error" message={form.errors.publish_at} />
      </div>
    </form>
  )
}
