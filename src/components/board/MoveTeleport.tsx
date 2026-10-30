import { useEffect, useState } from 'react'
import { STANDARD_BOTTOM_GAP } from '@/stores/boardStore'

const BASE = import.meta.env.BASE_URL || '/'

interface MoveTeleportProps {
  /** Задержка перед показом — время анимации переезда фигуры, мс. */
  delay?: number
  /** Длительность эффекта, мс (гифка: 13 кадров × 100 мс). */
  duration?: number
}

/**
 * Столб телепорта: фигура «прилетает» на клетку, а не приходит ногами.
 *
 * Гифка (129×225, 13 кадров по 100 мс = 1300 мс) вертикальная, поэтому
 * вписывается по высоте клетки (ширина ~57% клетки) и центрируется по
 * горизонтали. Низ столба (пыль от приземления) совмещается с базой
 * фигур (`STANDARD_BOTTOM_GAP`) — эффект стоит на той же линии, что и фигура.
 *
 * Используется при рокировке: на клетках короля и ладьи одновременно.
 * Появляется с задержкой `delay`: столько длится анимация переезда фигур,
 * столб вспыхивает уже под вставшими фигурами.
 */
export default function MoveTeleport({
  delay = 200,
  duration = 1300,
}: MoveTeleportProps) {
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
    <div className="absolute inset-0 flex items-end justify-center pointer-events-none z-20" aria-hidden="true">
      <img
        src={`${BASE}effects/Teleport.gif`}
        alt=""
        data-testid="move-teleport"
        draggable={false}
        style={{
          height: `${(1 - STANDARD_BOTTOM_GAP) * 100}%`,
          width: 'auto',
          marginBottom: `${STANDARD_BOTTOM_GAP * 100}%`,
          imageRendering: 'pixelated',
          // Столб бело-голубой: на светлой клетке без тёмного контура
          // он почти не виден. Контур даёт эффекту читаемость на любом фоне.
          filter: 'drop-shadow(0 0 1.5px rgba(0, 0, 0, 0.55))',
        }}
      />
    </div>
  )
}
