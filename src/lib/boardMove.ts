/**
 * Разбор FEN для определения хода по двум соседним позициям.
 *
 * Нужна доске, чтобы понять, что фигура только что заняла новую клетку:
 * сравнение позиций даёт этот факт напрямую, без опоры на `lastMove`
 * (который меняется ещё и при восстановлении партии).
 */

/**
 * Раскладка позиции FEN в массив из 64 клеток в порядке a8 → h1.
 * Пустая клетка — '', фигура — буква FEN ('P', 'p', 'n', ...).
 */
export function fenPlacement(fen: string): string[] {
  const placement = fen.trim().split(/\s+/)[0] ?? ''
  const squares: string[] = []
  for (const char of placement) {
    if (char === '/') continue
    if (char >= '1' && char <= '8') {
      for (let i = 0; i < Number(char); i++) squares.push('')
    } else {
      squares.push(char)
    }
  }
  return squares
}

/** Индекс клетки (0..63, a8 → h1) в алгебраическую запись: 'e4'. */
export function squareName(index: number): string {
  const file = String.fromCharCode(97 + (index % 8))
  const rank = 8 - Math.floor(index / 8)
  return `${file}${rank}`
}

/**
 * Клетка, на которую встала фигура, по двум соседним позициям.
 *
 * Возвращает `null`, если позиция изменилась не одним ходом:
 * восстановление партии, отмена хода, смена задачи —
 * там пыль из-под ноги показывать нечего. Взятие «епашта» (три
 * изменённые клетки) тоже распознаётся как ход — см. `analyzeMove`.
 */
export function findLandedSquare(prevFen: string, nextFen: string): string | null {
  return analyzeMove(prevFen, nextFen)?.landed ?? null
}

/** Ход, опознанный по двум соседним позициям. */
export interface AnalyzedMove {
  /** Клетка, на которую встала атакующая фигура — на ней пыль из-под ноги. */
  landed: string
  /**
   * Клетка, с которой снята фигура — на ней всплеск крови.
   * `null`, если взятия не было. У обычного взятия совпадает с `landed`,
   * у «епашта» — соседняя клетка (снятая пешка стоит в стороне от приземления).
   */
  captured: string | null
}

/** Виды эффектов, которые играются на клетках после хода. */
export type MoveFxKind = 'dust' | 'blood'

/** Эффект на одной клетке: пыль под приземлившейся фигурой или кровь снятой. */
export interface MoveFxItem {
  square: string
  kind: MoveFxKind
}

/**
 * Один ход по двум соседним позициям: куда встала фигура и откуда снята.
 *
 * Обычный ход (две изменённые клетки): `landed` — клетка с вставшей фигурой,
 * `captured` — та же клетка, если на ней до хода стояла фигура противника
 * (цвет по регистру FEN; превращение со взятием тоже ловится), иначе `null`.
 *
 * «Епашт» (три изменённые клетки): пешка встала на пустую клетку, а чужая
 * пешка исчезла с соседней — тогда `landed` и `captured` разные. Геометрия
 * проверяется (пешка пришла по диагонали, снята по вертикали), чтобы случайные
 * трёхклеточные изменения — например, восстановление партии — не счились ходом.
 *
 * Всё остальное (восстановление, отмена, смена задачи, рокировка — четыре
 * клетки) не ход и возвращает `null`.
 */
export function analyzeMove(prevFen: string, nextFen: string): AnalyzedMove | null {
  const before = fenPlacement(prevFen)
  const after = fenPlacement(nextFen)
  if (before.length !== 64 || after.length !== 64) return null

  const changed: number[] = []
  for (let i = 0; i < 64; i++) {
    if (before[i] !== after[i]) changed.push(i)
  }

  if (changed.length === 2) return analyzeSimpleMove(before, after, changed)
  if (changed.length === 3) return analyzeEnPassant(before, after, changed)
  return null
}

/** Обычный ход: одна клетка освободилась, вторая занята новой фигурой. */
function analyzeSimpleMove(before: string[], after: string[], changed: number[]): AnalyzedMove | null {
  const landedSquares = changed.filter((i) => after[i] !== '')
  if (landedSquares.length !== 1) return null
  const landed = landedSquares[0]

  const victim = before[landed]
  const captured = victim !== '' && isOppositeColor(victim, after[landed])
    ? squareName(landed)
    : null

  return { landed: squareName(landed), captured }
}

/**
 * Взятие «епашта»: пешка встала на пустую клетку за только что проехавшей
 * пешкой соперника, а её жертва исчезла с соседней клетки.
 *
 * Из трёх изменённых клеток: одна занята новой пешкой (`landed`), две
 * освободились — откуда пришла своя пешка и откуда снята чужая.
 */
function analyzeEnPassant(before: string[], after: string[], changed: number[]): AnalyzedMove | null {
  const landedSquares = changed.filter((i) => after[i] !== '')
  if (landedSquares.length !== 1) return null
  const landed = landedSquares[0]

  const landingPiece = after[landed]
  if (landingPiece !== 'P' && landingPiece !== 'p') return null
  if (before[landed] !== '') return null

  const others = changed.filter((i) => i !== landed)
  if (others.some((i) => after[i] !== '' || before[i] === '')) return null

  // Своя пешка — та, что ушла с `landed`; чужая — снята.
  const mover = others.find((i) => !isOppositeColor(before[i], landingPiece))
  const victim = others.find((i) => isOppositeColor(before[i], landingPiece))
  if (mover === undefined || victim === undefined) return null
  if (before[mover] !== landingPiece) return null
  if (before[victim] !== 'P' && before[victim] !== 'p') return null

  // Геометрия епашта: пешка пришла по диагонали на один шаг...
  if (fileOf(mover) !== fileOf(landed) - 1 && fileOf(mover) !== fileOf(landed) + 1) return null
  if (rowOf(mover) !== rowOf(landed) - 1 && rowOf(mover) !== rowOf(landed) + 1) return null
  // ...а снятая пешка стояла перед ней: та же вертикаль, соседняя горизонталь.
  if (fileOf(victim) !== fileOf(landed)) return null
  if (Math.abs(rowOf(victim) - rowOf(landed)) !== 1) return null

  return { landed: squareName(landed), captured: squareName(victim) }
}

/** Индекс вертикали клетки (0 = a, 7 = h). */
function fileOf(index: number): number {
  return index % 8
}

/** Индекс горизонтали клетки (0 = 8-я, 7 = 1-я). */
function rowOf(index: number): number {
  return Math.floor(index / 8)
}

/**
 * Эффекты одного хода — что и на каких клетках показывать.
 *
 * Обычное взятие: клетка приземления и клетка снятой фигуры совпадают —
 * кровь закрывает пыль, поэтому остаётся только кровь. «Епашт»: пыль под
 * приземлившейся пешкой и кровь на отдельной клетке снятой — играют вместе.
 */
export function moveEffects(move: AnalyzedMove): MoveFxItem[] {
  if (move.captured === move.landed) {
    return [{ square: move.landed, kind: 'blood' }]
  }
  const items: MoveFxItem[] = [{ square: move.landed, kind: 'dust' }]
  if (move.captured !== null) items.push({ square: move.captured, kind: 'blood' })
  return items
}

/** Фигуры разных цветов: FEN пишет белые заглавными, чёрные — строчными. */
function isOppositeColor(a: string, b: string): boolean {
  const aIsWhite = a === a.toUpperCase()
  const bIsWhite = b === b.toUpperCase()
  return aIsWhite !== bIsWhite
}
