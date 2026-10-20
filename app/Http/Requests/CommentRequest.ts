import { FormRequest } from '@orieljs/framework'

export class CommentRequest extends FormRequest {
  /** Get the validation rules that apply to the request. */
  rules() {
    return {
      body: ['required', 'string', 'max:2000'],
    } as const
  }
}
