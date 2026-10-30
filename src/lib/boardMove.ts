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
 * там пыль из-под ноги показывать нечего. «Епашт» (три изменённые клетки)
 * и рокировка (четыре) тоже распознаются как ход — см. `analyzeMove`.
 */
export function findLandedSquare(prevFen: string, nextFen: string): string | null {
  return analyzeMove(prevFen, nextFen)?.landed ?? null
}

/** Ход, опознанный по двум соседним позициям. */
export interface AnalyzedMove {
  /**
   * Клетка, на которую встала атакующая фигура — на ней пыль из-под ноги.
   * У рокировки — клетка короля.
   */
  landed: string
  /**
   * Клетка, откуда ушла фигура. Нужна, чтобы по расстоянию выбрать анимацию:
   * ход на одно поле — обычная пыль, дальше — прыжковая (`jump`).
   * `null` быть не должно, но на всякий случай пыль считается стандартной.
   */
  from: string | null
  /**
   * Клетка, с которой снята фигура — на ней всплеск крови.
   * `null`, если взятия не было. У обычного взятия совпадает с `landed`,
   * у «епашта» — соседняя клетка (снятая пешка стоит в стороне от приземления).
   */
  captured: string | null
  /**
   * Рокировка: клетки, куда телепортируются король и ладья.
   * `null`, если это не рокировка.
   */
  castling: { king: string; rook: string } | null
}

/** Виды эффектов, которые играются на клетках после хода. */
export type MoveFxKind = 'dust' | 'jump' | 'blood' | 'teleport'

/** Эффект на одной клетке: пыль, прыжковая пыль, кровь снятой или телепорт. */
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
 * «Рокировка» (четыре изменённые клетки): король и ладья поменялись местами —
 * см. `analyzeCastling`, там тоже строгая геометрия.
 *
 * Всё остальное (восстановление, отмена, смена задачи) не ход и возвращает
 * `null`.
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
  if (changed.length === 4) return analyzeCastling(before, after, changed)
  return null
}

/** Обычный ход: одна клетка освободилась, вторая занята новой фигурой. */
function analyzeSimpleMove(before: string[], after: string[], changed: number[]): AnalyzedMove | null {
  const landedSquares = changed.filter((i) => after[i] !== '')
  if (landedSquares.length !== 1) return null
  const landed = landedSquares[0]

  // Клетка отправления — та, что после хода пуста.
  const origin = changed.find((i) => after[i] === '')
  if (origin === undefined) return null

  const victim = before[landed]
  const captured = victim !== '' && isOppositeColor(victim, after[landed])
    ? squareName(landed)
    : null

  return {
    landed: squareName(landed),
    from: squareName(origin),
    captured,
    castling: null,
  }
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

  return { landed: squareName(landed), from: squareName(mover), captured: squareName(victim), castling: null }
}

/**
 * Рокировка: четыре изменённые клетки — король и ладья поменялись местами.
 *
 * Из четырёх клеток две освободились (откуда ушли) и две заняты (куда встали).
 * Проверяем геометрию, чтобы случайное четырёхклеточное изменение —
 * восстановление партии, отмена — не счелось рокировкой:
 *
 * - король вышел с e-вертикали (file 4) ровно на две клетки — на g или c;
 * - ладья пришла с угла той же горизонтали — с h (при короле на g) или
 *   с a (при короле на c) — на соседнюю с королём клетку (f или d);
 * - цвет короля и ладьи одинаков.
 */
function analyzeCastling(before: string[], after: string[], changed: number[]): AnalyzedMove | null {
  // Клетки назначения: на них после хода стоят король и ладья.
  const kingLanding = changed.find((i) => after[i] === 'K' || after[i] === 'k')
  const rookLanding = changed.find((i) => after[i] === 'R' || after[i] === 'r')
  if (kingLanding === undefined || rookLanding === undefined) return null
  // Клетки отправления: оттуда они ушли.
  const kingOrigin = changed.find((i) => before[i] === 'K' || before[i] === 'k')
  const rookOrigin = changed.find((i) => before[i] === 'R' || before[i] === 'r')
  if (kingOrigin === undefined || rookOrigin === undefined) return null

  // Каждая фигура встала на пустую клетку (рокировка без взятия)...
  if (before[kingLanding] !== '' || before[rookLanding] !== '') return null
  // ...а свои клетки освободились.
  if (after[kingOrigin] !== '' || after[rookOrigin] !== '') return null
  // Цвета согласованы: король и ладья одного цвета, и это их исходные фигуры.
  if (isOppositeColor(before[kingOrigin], after[kingLanding])) return null
  if (isOppositeColor(before[rookOrigin], after[rookLanding])) return null
  if (isOppositeColor(after[kingLanding], after[rookLanding])) return null

  // Всё на одной горизонтали.
  const rank = rowOf(kingOrigin)
  if (rowOf(kingLanding) !== rank || rowOf(rookOrigin) !== rank || rowOf(rookLanding) !== rank) return null
  // Король — с e-вертикали, отходит ровно на две клетки: g (короткая) или c (длинная).
  if (fileOf(kingOrigin) !== 4) return null
  const kingFile = fileOf(kingLanding)
  // Ладья — с угла и встала рядом с королём.
  if (kingFile === 6) {
    // Короткая: король g, ладья h → f.
    if (fileOf(rookOrigin) !== 7 || fileOf(rookLanding) !== 5) return null
  } else if (kingFile === 2) {
    // Длинная: король c, ладья a → d.
    if (fileOf(rookOrigin) !== 0 || fileOf(rookLanding) !== 3) return null
  } else {
    return null
  }

  return {
    landed: squareName(kingLanding),
    from: squareName(kingOrigin),
    captured: null,
    castling: { king: squareName(kingLanding), rook: squareName(rookLanding) },
  }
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
 * Рокировка: столб телепорта на клетках короля и ладьи — они «прилетают»,
 * а не идут ногами, поэтому пыль тут неуместна. Обычное взятие: клетка
 * приземления и клетка снятой фигуры совпадают — кровь закрывает пыль,
 * поэтому остаётся только кровь. «Епашт»: пыль под приземлившейся пешкой
 * и кровь на отдельной клетке снятой — играют вместе.
 *
 * Пыль двух видов: ход на одно поле — обычная (`dust`, пыль из-под ноги),
 * на два и больше — прыжковая (`jump`, `JumpFootDust.gif`): кони, двойные
 * шаги пешек, ходы слонов/ладей/ферзей вглубь. Расстояние — чебышёвское
 * (максимум из разницы вертикали и горизонтали): конь g1→f3 = 2.
 */
export function moveEffects(move: AnalyzedMove): MoveFxItem[] {
  if (move.castling) {
    return [
      { square: move.castling.king, kind: 'teleport' },
      { square: move.castling.rook, kind: 'teleport' },
    ]
  }
  if (move.captured === move.landed) {
    return [{ square: move.landed, kind: 'blood' }]
  }
  const isJump = move.from !== null && squareDistance(move.from, move.landed) > 1
  const items: MoveFxItem[] = [{ square: move.landed, kind: isJump ? 'jump' : 'dust' }]
  if (move.captured !== null) items.push({ square: move.captured, kind: 'blood' })
  return items
}

/** Расстояние между клетками в клетках (чебышёвское): ход коня g1→f3 = 2. */
function squareDistance(a: string, b: string): number {
  const fileA = a.charCodeAt(0) - 97
  const fileB = b.charCodeAt(0) - 97
  const rankA = Number(a[1])
  const rankB = Number(b[1])
  return Math.max(Math.abs(fileA - fileB), Math.abs(rankA - rankB))
}

/** Фигуры разных цветов: FEN пишет белые заглавными, чёрные — строчными. */
function isOppositeColor(a: string, b: string): boolean {
  const aIsWhite = a === a.toUpperCase()
  const bIsWhite = b === b.toUpperCase()
  return aIsWhite !== bIsWhite
}
