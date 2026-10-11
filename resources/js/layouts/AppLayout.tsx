import type { ReactNode } from 'react'
import SiteHeader from '@/components/SiteHeader'

/** The signed-in pages' frame (dashboard, editor, notifications, settings): the site header, then the page. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page px-5 py-20">{children}</main>
    </>
  )
}
