import { FormRequest } from '@orieljs/framework'
import type { Rules } from '@orieljs/framework/contracts'

export class CommentRequest extends FormRequest {
  /** Get the validation rules that apply to the request. */
  rules(): Rules {
    return {
      body: ['required', 'string', 'max:2000'],
    }
  }
}
