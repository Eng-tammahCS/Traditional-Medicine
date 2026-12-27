'use client'

import { useEffect, useState, type RefObject } from 'react'

// Neither the gallery nor the subject cards should cycle while the reader is away.
export function useMotionVisibility(target: RefObject<HTMLElement | null>, enabled: boolean) {
  const [inView, setInView] = useState(false)
  const [canMove, setCanMove] = useState(false)

  useEffect(() => {
    const element = target.current
    if (!enabled || !element) return
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setCanMove(!document.hidden && !preference.matches)
    const observer = new IntersectionObserver(([entry]) => {
      setInView(entry.intersectionRatio >= 0.15)
    }, { threshold: 0.15 })
    observer.observe(element)
    update()
    document.addEventListener('visibilitychange', update)
    preference.addEventListener('change', update)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', update)
      preference.removeEventListener('change', update)
    }
  }, [enabled, target])

  return enabled && inView && canMove
}
