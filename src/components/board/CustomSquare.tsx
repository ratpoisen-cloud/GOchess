import { forwardRef, type CSSProperties, type MouseEvent as ReactMouseEvent, type ReactNode, type TouchEvent as ReactTouchEvent } from 'react'
import MoveDust from './MoveDust'
import MoveSplash from './MoveSplash'
import MoveTeleport from './MoveTeleport'
import type { MoveFxItem } from '@/lib/boardMove'

const BASE = import.meta.env.BASE_URL || '/'

/** Эффекты одного хода: что и на каких клетках показывать. */
export interface MoveFx {
  /** Счётчик запусков: с новым ходом растёт и перезапускает эффекты. */
  seq: number
  /**
   * Клетки с эффектами: пыль под приземлившейся фигурой (обычная — ход на
   * одно поле, прыжковая `jump` — на два и больше), кровь на клетке снятой
   * фигуры, столб телепорта при рокировке. Обычное взятие — одна клетка
   * с кровью; «епашт» — две клетки: пыль и кровь играют одновременно;
   * рокировка — две клетки с телепортом (король и ладья).
   */
  items: MoveFxItem[]
}

/** Данные, которые нужны клетке для отрисовки подсветок и оверлеев. */
export interface CustomSquareData {
  moveSet: Set<string>
  captureSet: Set<string>
  endGameEmojiMap: Map<string, string>
  reactionEmojiMap: Map<string, { emojiUrl: string; id: string }>
  visibleSquares: string[] | null
  boardOrientation: 'white' | 'black'
  selectedSquare: string | null
  lastMove: { from: string; to: string } | null
  checkSquare: string | null
  isGameOver: boolean
  isCheckmate: boolean
  defeatedKingSquare?: string | null
  bombs: string[]
  /** Клетка с эффектом хода и счётчик запусков. */
  moveFx: MoveFx | null
  animationDuration: number
  getPiece: (square: string) => unknown
  onHoverSquare: (square: string | null) => void
  onSquareMouseEnter?: (square: string) => void
  onSquareMouseLeave?: () => void
  onContextMenu: (square: string, e: ReactMouseEvent) => void
  onTouchStart: (square: string, e: ReactTouchEvent) => void
  onTouchEnd: () => void
  onTouchMove: () => void
}

interface CustomSquareProps extends CustomSquareData {
  square: string
  children: ReactNode
  style: Record<string, string | number>
}

/**
 * Одна клетка доски: фигура, туман, подсветки, оверлеи и пыль из-под ноги.
 *
 * Вынесено отдельным компонентом (а не телом `customSquare`) потому, что
 * react-chessboard вызывает `customSquare` как тип компонента. Если такая
 * функция меняет identity, React перемонтирует все 64 клетки, а вместе с
 * ними — эффект пыли: его таймеры стартуют заново и пыль проигрывается
 * при каждом рендере доски. Здесь компонент стабилен, меняются только пропы.
 */
const CustomSquare = forwardRef<HTMLDivElement, CustomSquareProps>(function CustomSquare(
  {
    square,
    children,
    style,
    moveSet,
    captureSet,
    endGameEmojiMap,
    reactionEmojiMap,
    visibleSquares,
    boardOrientation,
    selectedSquare,
    lastMove,
    checkSquare,
    isGameOver,
    isCheckmate,
    defeatedKingSquare,
    bombs,
    moveFx,
    animationDuration,
    getPiece,
    onHoverSquare,
    onSquareMouseEnter,
    onSquareMouseLeave,
    onContextMenu,
    onTouchStart,
    onTouchEnd,
    onTouchMove,
  },
  ref,
) {
  const isSquareVisible = !visibleSquares || visibleSquares.includes(square)

  const fileIdx = square.charCodeAt(0) - 97
  const rankIdx = 8 - parseInt(square[1], 10)
  const x = boardOrientation === 'black' ? 7 - fileIdx : fileIdx
  const y = boardOrientation === 'black' ? 7 - rankIdx : rankIdx
  const bgX = (x / 11) * 100
  const bgY = (y / 11) * 100

  const isActiveMove = moveSet.has(square) && isSquareVisible
  const isActiveCapture = captureSet.has(square) && isSquareVisible
  const isSelected = selectedSquare === square && isSquareVisible
  const isLastMove = lastMove && (lastMove.from === square || lastMove.to === square) && isSquareVisible
  const isCheck = checkSquare === square && isSquareVisible
  // Клетка с эффектом хода: пыль под фигурой или кровь снятой фигуры.
  const fxKind = moveFx?.items.find((item) => item.square === square)?.kind

  const endGameUrl = endGameEmojiMap.get(square)
  const reactionEmoji = reactionEmojiMap.get(square)

  return (
    <div
      ref={ref}
      style={{ ...style, position: 'relative' } as CSSProperties}
      data-square={square}
      className={`
          ${isSelected ? 'highlight-selected' : ''}
          ${isLastMove ? 'highlight-last-move' : ''}
          ${isCheck ? 'highlight-check' : ''}
        `}
      onMouseEnter={() => {
        if (isGameOver) return
        if (getPiece(square)) onHoverSquare(square)
        onSquareMouseEnter?.(square)
      }}
      onMouseLeave={() => {
        onHoverSquare(null)
        onSquareMouseLeave?.()
      }}
      onContextMenu={(e) => onContextMenu(square, e)}
      onTouchStart={(e) => onTouchStart(square, e)}
      onTouchEnd={onTouchEnd}
      onTouchMove={onTouchMove}
    >
      <div
        key="piece"
        style={{
          width: '100%',
          height: '100%',
          transform: (defeatedKingSquare === square || (isCheckmate && isCheck)) ? 'rotate(90deg)' : 'none',
          transition: 'transform 0.8s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.8s ease-in-out',
          transformOrigin: 'center center',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1,
          opacity: isSquareVisible ? 1 : 0
        }}
      >
        {children}
      </div>

      <div
        key="fog"
        className="absolute inset-0 z-10 pointer-events-none transition-opacity duration-700 ease-in-out"
        style={{
          backgroundColor: '#1a1c2c',
          backgroundImage: `url(${BASE}engine/fog.svg)`,
          backgroundSize: '1200%',
          backgroundRepeat: 'repeat',
          backgroundPosition: `${bgX}% ${bgY}%`,
          backgroundBlendMode: 'overlay',
          filter: 'grayscale(1) contrast(1.1) brightness(0.9)',
          imageRendering: 'pixelated',
          opacity: isSquareVisible ? 0 : 1,
          display: visibleSquares ? 'block' : 'none'
        }}
      />

      {/* Ключи обязательны: без них React сверяет соседей по индексу, и при
          появлении/исчезновении подсветки эффект пыли перемонтируется —
          его таймеры стартуют заново и пыль вспыхивает без хода. */}
      {isActiveMove && !isActiveCapture && <div key="move-highlight" className="highlight-possible" />}
      {isActiveCapture && <div key="capture-highlight" className="highlight-capture" />}

      {fxKind === 'dust' && (
        <MoveDust key={`dust-${moveFx?.seq}`} delay={animationDuration} />
      )}
      {fxKind === 'jump' && (
        <MoveDust
          key={`jump-${moveFx?.seq}`}
          delay={animationDuration}
          duration={900}
          src={`${BASE}effects/JumpFootDust.gif`}
        />
      )}
      {fxKind === 'blood' && (
        <MoveSplash key={`splash-${moveFx?.seq}`} delay={animationDuration} />
      )}
      {fxKind === 'teleport' && (
        <MoveTeleport key={`teleport-${moveFx?.seq}`} delay={animationDuration} />
      )}

      {bombs.includes(square) && isSquareVisible && (
        <div key="bomb" className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
          <div className="animate-pulse flex items-center justify-center" style={{ width: '45%', height: '45%', filter: 'drop-shadow(0 0 6px rgba(239, 68, 68, 0.75))' }}>
            <img src={`${BASE}emojis/spells/bomb.png`} alt="bomb" className="w-full h-full object-contain" style={{ imageRendering: 'pixelated' }} />
          </div>
        </div>
      )}

      {endGameUrl && (
        <div key="endgame" className="absolute inset-0 flex items-center justify-center pointer-events-none z-[60]">
          <div className="animate-bounce-subtle flex items-center justify-center" style={{ width: '60%', height: '60%', filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.5))' }}>
            <img src={endGameUrl} alt="endgame-status" className="w-full h-full object-contain" />
          </div>
        </div>
      )}

      {reactionEmoji && (
        <div key="reaction" className="absolute inset-0 flex items-center justify-center pointer-events-none z-50">
          <div className="animate-bounce flex items-center justify-center" style={{ width: '45%', height: '45%' }}>
            <img src={reactionEmoji.emojiUrl} alt="reaction" className="w-full h-full object-contain" />
          </div>
        </div>
      )}
    </div>
  )
})

export default CustomSquare
