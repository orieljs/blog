import { FormRequest } from '@orieljs/framework'
import type { Rules } from '@orieljs/framework/contracts'

/** What the editor sends. Tags are ids; publish_at is an ISO date, sent only with "Schedule for…". */
export interface PostInput {
  title: string
  excerpt: string
  body: string
  tags?: Array<string | number>
  action: 'draft' | 'publish' | 'schedule'
  publish_at?: string
}

export class PostRequest extends FormRequest {
  /** Get the validation rules that apply to the request. */
  rules(): Rules {
    return {
      title: ['required', 'string', 'max:255'],
      excerpt: ['required', 'string', 'max:500'],
      body: ['required', 'string'],
      tags: ['nullable', 'array'],
      'tags.*': ['integer', 'exists:tags,id'],
      // The image rule reads the file's bytes: a renamed script or an SVG is not a cover.
      cover: 'nullable|image|extensions:jpg,jpeg,png,webp|max:2048|dimensions:min_width=800,min_height=400',
      action: ['required', 'in:draft,publish,schedule'],
      // A form sends the field empty when the post isn't being scheduled.
      publish_at: 'nullable|required_if:action,schedule|date|after:now',
    }
  }

  /** Get the custom messages for the validator errors. */
  override messages(): Record<string, string> {
    return {
      'publish_at.required_if': 'Choose when the post goes live.',
      'publish_at.after': 'Choose a time in the future.',
      'cover.dimensions': 'The cover must be at least 800 × 400 pixels.',
    }
  }
}
