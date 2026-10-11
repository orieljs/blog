import { formatDate } from '@/lib/dates'

/** "by Mira Okafor on 8 October 2026": a sentence, not a dotted list. */
export default function Byline({ author, date, strong = false }: { author: string; date: string | null; strong?: boolean }) {
  return (
    <p className="text-dim">
      by <span className={strong ? 'text-pure-white' : 'text-ash'}>{author}</span>
      {date ? (
        <>
          {' '}on <time dateTime={date}>{formatDate(date)}</time>
        </>
      ) : null}
    </p>
  )
}
