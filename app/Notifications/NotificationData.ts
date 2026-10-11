/**
 * What every notification stores for the database channel (its toArray()), and what the notifications page and the
 * bell show: one sentence, and where clicking it goes.
 */
export type NotificationData = {
  message: string
  url: string
}
