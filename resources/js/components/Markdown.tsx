import ReactMarkdown from 'react-markdown'

/**
 * A post's Markdown, rendered in the browser with no plugins (CommonMark). A `#` heading becomes a section heading,
 * under the page's title. Raw HTML in the source is shown as text, never turned into elements, and links keep only
 * safe protocols, so a post can't inject markup or scripts.
 */
export default function Markdown({ children, className }: { children: string; className?: string }) {
  return (
    <div className={className}>
      <ReactMarkdown components={{ h1: 'h2' }}>{children}</ReactMarkdown>
    </div>
  )
}
