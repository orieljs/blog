import { Head } from '@orieljs/inertia-react'
import type { ReactNode } from 'react'
import SiteHeader from '@/components/SiteHeader'

/**
 * The signed-in pages' frame (dashboard, editor, notifications, settings): the site header, then the page. `title`,
 * when given, is the document's title (the settings pages pass it, as the kit's pages do).
 */
export default function AppLayout({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <>
      {title === undefined ? null : <Head title={title} />}
      <SiteHeader />
      <main className="mx-auto grid w-full max-w-page content-start gap-6 px-5 py-20">{children}</main>
    </>
  )
}
