/**
 * The status region of an admin page ("Hid the comment by Mira Okafor on “Routes that read well”.", "Renamed “Live” to
 * “Live components”."). It is always rendered, empty until there is a message, so screen readers announce the message
 * when an update brings it.
 */
export default function Status({ message }: { message: string }) {
  return (
    <p role="status" class="status">
      {message}
    </p>
  )
}
