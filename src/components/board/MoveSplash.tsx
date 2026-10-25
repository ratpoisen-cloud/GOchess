import { useEffect, useState } from 'react'

const BASE = import.meta.env.BASE_URL || '/'

interface MoveSplashProps {
  /** Задержка перед показом — время анимации переезда фигуры, мс. */
  delay?: number
  /** Длительность эффекта, мс (длина гифки: 5 кадров × 100 мс). */
  duration?: number
  /** Ширина эффекта в долях клетки. */
  width?: number
}

/**
 * Всплеск крови на клетке, с которой снята фигура.
 *
 * Гифка (86×86, 5 кадров по 100 мс) показывается на клетке назначения —
 * той, где встала бьющая фигура, — и через `duration` убирается из DOM.
 * Появляется с задержкой `delay`: столько длится анимация переезда фигуры,
 * поэтому кровь льётся уже под ударившей фигурой, а не под летящей.
 *
 * В отличие от пыли, кровь центрируется по клетке: сплэш закрывает всю
 * площадь, а не стелется из-под ноги.
 */
export default function MoveSplash({
  delay = 200,
  duration = 500,
  width = 1,
}: MoveSplashProps) {
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const showTimer = setTimeout(() => setShown(true), delay)
    const hideTimer = setTimeout(() => setShown(false), delay + duration)
    return () => {
      clearTimeout(showTimer)
      clearTimeout(hideTimer)
    }
  }, [delay, duration])

  if (!shown) return null

  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20" aria-hidden="true">
      <img
        src={`${BASE}effects/LargeBloodSplash.gif`}
        alt=""
        data-testid="move-splash"
        draggable={false}
        style={{
          width: `${width * 100}%`,
          height: 'auto',
          imageRendering: 'pixelated',
        }}
      />
    </div>
  )
}
