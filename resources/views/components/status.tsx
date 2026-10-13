/**
 * The status region of an admin page ("Hid the comment by Mira Okafor on “Routes that read well”.", "Renamed “Live” to
 * “Live components”."). It is always rendered, empty until there is a message, so screen readers announce the message
 * when an update brings it; `o:announce` announces it again when an action brings the same one.
 */
export default function Status({ message }: { message: string }) {
  return (
    <p role="status" class="status" o:announce>
      {message}
    </p>
  )
}
