// Runs in the page (tests/Browser/light.spec.ts reads it): the text whose colour is under 3:1 against the solid
// background behind it. Plain JavaScript, so the test project needs no DOM types.
(() => {
  const rgb = (value) => {
    const parts = value.match(/[\d.]+/g).map(Number)
    return [parts[0], parts[1], parts[2], parts[3] ?? 1]
  }
  const luminance = ([r, g, b]) =>
    [r, g, b]
      .map((c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4))
      .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0)
  // The first solid background behind an element, or 'gradient' when a gradient or an image comes first.
  const background = (element) => {
    for (let node = element; node !== null; node = node.parentElement) {
      const style = getComputedStyle(node)
      if (style.backgroundImage !== 'none') return 'gradient'
      const colour = rgb(style.backgroundColor)
      if (colour[3] > 0.5) return colour
    }
    return rgb(getComputedStyle(document.documentElement).backgroundColor)
  }

  const found = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const element = node.parentElement
    const text = node.textContent?.trim() ?? ''
    if (element === null || text === '' || element.closest('[aria-hidden="true"], .sr-only, script, style, svg') !== null) continue
    const box = element.getBoundingClientRect()
    if (box.width === 0 || box.height === 0 || getComputedStyle(element).visibility === 'hidden') continue
    const behind = background(element)
    if (behind === 'gradient') continue
    const [high, low] = [luminance(rgb(getComputedStyle(element).color)), luminance(behind)].sort((a, b) => b - a)
    const ratio = (high + 0.05) / (low + 0.05)
    if (ratio < 3) found.push(`${ratio.toFixed(2)} “${text.slice(0, 40)}” <${element.tagName.toLowerCase()} class="${element.getAttribute('class') ?? ''}">`)
  }
  return found
})()
