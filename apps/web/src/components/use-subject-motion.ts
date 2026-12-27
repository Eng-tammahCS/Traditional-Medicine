'use client'

import { useEffect, useRef, useState } from 'react'

const step = 4000

// Keep the actual links in RTL reading order. Only the emphasis travels.
export function useSubjectMotion(count: number) {
  const grid = useRef<HTMLDivElement>(null)
  const [inView, setInView] = useState(false)
  const [canMove, setCanMove] = useState(false)
  const [paused, setPaused] = useState(false)
  const [index, setIndex] = useState(0)
  const [hovered, setHovered] = useState<number | null>(null)
  const [focused, setFocused] = useState<number | null>(null)
  const enabled = count > 1
  const selected = focused ?? hovered
  const visible = enabled && inView && canMove
  const playing = visible && !paused && selected === null

  useEffect(() => {
    const element = grid.current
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
  }, [enabled])

  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => setIndex((i) => (i + 1) % count), step)
    return () => window.clearTimeout(timer)
  }, [playing, index, count])

  return {
    grid, paused, playing, step, toggle: () => setPaused((value) => !value),
    spotlight: selected ?? (visible ? index % count : null),
    setHovered, setFocused,
  }
}
