import type { ReactNode } from 'react'
import SiteHeader from '@/components/SiteHeader'

/** The reading pages' frame: the site header, then one 900px column. */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-page px-5 pb-24 pt-10">{children}</main>
    </>
  )
}
