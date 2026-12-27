'use client'

import Image from 'next/image'
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { Pause, Play } from '@phosphor-icons/react'
import { useMotionVisibility } from './use-motion-visibility'

const illustrations = [
  {
    src: '/rose-folio.webp',
    title: 'الورد الدمشقي والمخطوطات',
    alt: 'وردة دمشقية وغصن زيتون ينبثقان من صفحات كتاب نباتي مفتوح بجوار مهراس نحاسي',
  },
  {
    src: '/pomegranate-vessel.webp',
    title: 'الرمان والزعفران',
    alt: 'قارورة ماء ورد فيروزية مزخرفة بالذهب تحيط بها أزهار الزعفران وثمار الرمان على صينية نحاسية',
  },
  {
    src: '/botanical-study.webp',
    title: 'دراسة النباتات',
    alt: 'مجهر نحاسي بجوار كتب ورسمة نباتية لغصن نارنج يحمل أزهارًا بيضاء وثمارًا برتقالية',
  },
]
const interval = 6000

export function HeroGallery() {
  const gallery = useRef<HTMLElement>(null)
  const controls = useRef<HTMLDivElement>(null)
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null)
  const [frame, setFrame] = useState({ index: 0, previous: -1, direction: 1 })
  const [images, setImages] = useState(() => illustrations.map(() => 'pending'))
  const [paused, setPaused] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [dragging, setDragging] = useState(false)
  const available = illustrations.map((_, i) => i).filter(i => images[i] !== 'failed')
  const current = available.includes(frame.index) ? frame.index : available[0]
  const visible = useMotionVisibility(gallery, available.length > 1)
  const ready = !images.includes('pending')
  const playing = ready && visible && !paused && !focused && !hovered && !dragging

  function neighbour(step: number) {
    return available[(available.indexOf(current) + step + available.length) % available.length]
  }
  const next = neighbour(1)

  function show(index: number) {
    if (index !== current && images[index] === 'ready') {
      setFrame({ index, previous: current, direction: index === next ? 1 : -1 })
    }
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>) {
    const target = {
      ArrowLeft: next, ArrowRight: neighbour(-1), Home: available[0], End: available.at(-1),
    }[event.key]
    if (target === undefined) return
    event.preventDefault()
    show(target)
    controls.current?.querySelector<HTMLButtonElement>('[data-slide="' + target + '"]')?.focus()
  }

  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => {
      setFrame({ index: next, previous: current, direction: 1 })
    }, interval)
    return () => window.clearTimeout(timer)
  }, [playing, current, next])

  function mark(index: number, status: 'ready' | 'failed') {
    setImages(previous => previous.map((value, i) => i === index ? status : value))
  }

  function toggle() {
    // An explicit resume must work even while the pointer or keyboard is on the button.
    if (paused) {
      setFocused(false)
      setHovered(false)
    }
    setPaused(!paused)
  }

  if (!available.length) return null
  return (
    <section
      className="hero-art"
      ref={gallery}
      aria-label="مشاهد من التراث الطبي"
      aria-roledescription="عرض صور"
      data-index={current}
      data-playing={playing}
      data-direction={frame.direction}
      style={{ '--hero-duration': interval + 'ms' } as CSSProperties}
      onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(true) }}
      onPointerLeave={event => { if (event.pointerType === 'mouse') setHovered(false) }}
      onFocusCapture={event => setFocused(event.target.matches(':focus-visible'))}
      onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false) }}
    >
      <div
        className="hero-paper"
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0) return
          event.currentTarget.setPointerCapture(event.pointerId)
          swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
          setDragging(true)
        }}
        onPointerUp={event => {
          const start = swipe.current
          if (!start || event.pointerId !== start.id) return
          const dx = event.clientX - start.x
          const dy = event.clientY - start.y
          if (Math.abs(dx) >= 32 && Math.abs(dx) > Math.abs(dy) * 1.25) {
            show(dx > 0 ? next : neighbour(-1))
          }
        }}
        onLostPointerCapture={event => {
          if (swipe.current?.id === event.pointerId) {
            swipe.current = null
            setDragging(false)
          }
        }}
      >
        <div className="hero-stage" aria-live={playing ? 'off' : 'polite'} aria-atomic="true">
          {available.map(i => (
            <Image
              key={illustrations[i].src}
              className="hero-slide"
              aria-hidden={i !== current}
              data-exiting={i === frame.previous}
              src={illustrations[i].src}
              alt={illustrations[i].alt}
              width={1536}
              height={1024}
              sizes="(max-width: 430px) 70vw, (max-width: 820px) 350px, (max-width: 1370px) 43vw, 570px"
              preload={i === 0}
              fetchPriority={i === 0 ? undefined : 'low'}
              draggable={false}
              onLoad={() => mark(i, 'ready')}
              onError={() => mark(i, 'failed')}
            />
          ))}
        </div>
      </div>
      {available.length > 1 && (
        <div className="hero-controls" ref={controls} role="group" aria-label="التحكّم في الصور">
          {available.map(i => (
            <button
              key={i}
              type="button"
              className="hero-dot"
              data-slide={i}
              aria-label={'عرض صورة ' + illustrations[i].title}
              aria-current={i === current ? 'true' : undefined}
              disabled={images[i] !== 'ready'}
              onClick={() => show(i)}
              onKeyDown={navigate}
            >
              <Image src={illustrations[i].src} alt="" width={60} height={40} sizes="60px" draggable={false} />
            </button>
          ))}
          <button
            type="button"
            className="hero-toggle"
            aria-label={paused ? 'استئناف عرض الصور' : 'إيقاف عرض الصور مؤقتًا'}
            title={paused ? 'استئناف عرض الصور' : 'إيقاف عرض الصور مؤقتًا'}
            onClick={toggle}
          >
            {paused ? <Play size={16} weight="fill" aria-hidden /> : <Pause size={16} weight="fill" aria-hidden />}
          </button>
        </div>
      )}
    </section>
  )
}
