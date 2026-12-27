'use client'

import { useEffect, useRef, useState } from 'react'
import { useMotionVisibility } from './use-motion-visibility'

const step = 4000

// Keep the actual links in RTL reading order. Only the emphasis travels.
export function useSubjectMotion(count: number) {
  const grid = useRef<HTMLDivElement>(null)
  const [paused, setPaused] = useState(false)
  const [index, setIndex] = useState(0)
  const [hovered, setHovered] = useState<number | null>(null)
  const [focused, setFocused] = useState<number | null>(null)
  const enabled = count > 1
  const selected = focused ?? hovered
  const visible = useMotionVisibility(grid, enabled)
  const playing = visible && !paused && selected === null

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
