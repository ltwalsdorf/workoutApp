import { useLayoutEffect, useRef } from 'react'

/**
 * Slides reordered cards from their old position to their new one (FLIP).
 * Give each card `ref={flip.ref(key)}` with a stable key, and call `flip.snapshot(key)` just before moving it.
 */
export function useFlip() {
  const els = useRef(new Map<string, HTMLElement>())
  const before = useRef<{ tops: Map<string, number>; moved: string } | null>(null)

  useLayoutEffect(() => {
    const prev = before.current
    before.current = null
    if (!prev || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    els.current.forEach((el, key) => {
      const top = prev.tops.get(key)
      const dy = top == null ? 0 : top - el.getBoundingClientRect().top
      if (!dy) return
      if (key === prev.moved) el.style.zIndex = '1' // the tapped card slides over its neighbor
      const a = el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], {
        duration: 220,
        easing: 'cubic-bezier(.2, 0, 0, 1)',
      })
      a.onfinish = a.oncancel = () => (el.style.zIndex = '')
    })
  })

  return {
    ref: (key: string) => (el: HTMLElement | null) => void (el ? els.current.set(key, el) : els.current.delete(key)),
    snapshot: (moved: string) => {
      before.current = { tops: new Map([...els.current].map(([k, el]) => [k, el.getBoundingClientRect().top])), moved }
    },
  }
}
