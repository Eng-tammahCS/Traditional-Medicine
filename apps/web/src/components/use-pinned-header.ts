import { useEffect, useState } from 'react'

// Keep the bar in the tab order and use separate thresholds to prevent jitter near the top.
export function usePinnedHeader() {
  const [compact, setCompact] = useState(false)
  useEffect(() => {
    let frame = 0
    function measure() {
      frame = 0
      const top = window.scrollY
      if (top > 52 || top < 12) setCompact(top > 52)
    }
    function scroll() {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    measure()
    window.addEventListener('scroll', scroll, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', scroll)
    }
  }, [])
  return compact
}
