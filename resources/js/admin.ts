// The admin area (/admin) is Live: its pages render on the server and this runtime sends the clicks back.
import { Live } from '@orieljs/live-client'
import { applyAppearance, getAppearance, initializeAppearance, onAppearanceChange, setAppearance, type Appearance } from './appearance'

initializeAppearance()

/** Every Light / Dark / System switch on the page shows the current choice. */
function showAppearance(appearance: Appearance): void {
  for (const element of document.querySelectorAll<HTMLElement>('[data-appearance]')) {
    element.setAttribute('aria-pressed', String(element.dataset.appearance === appearance))
  }
}

document.addEventListener('click', (event) => {
  const choice = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-appearance]') : null
  if (choice) setAppearance(choice.dataset.appearance as Appearance)
})

onAppearanceChange(showAppearance)
// o:navigate swaps the page: show the browser's state on the new one (another tab may have changed the theme).
window.addEventListener('live:navigated', () => {
  applyAppearance(getAppearance())
  showAppearance(getAppearance())
})
showAppearance(getAppearance())

Live.start()
