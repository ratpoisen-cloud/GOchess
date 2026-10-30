import { describe, it, expect } from 'vitest'
import { fenPlacement, squareName, findLandedSquare, analyzeMove, moveEffects } from '@/lib/boardMove'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

describe('fenPlacement', () => {
  it('раскладывает позицию на 64 клетки', () => {
    const squares = fenPlacement(START)
    expect(squares).toHaveLength(64)
    expect(squares[0]).toBe('r')
    expect(squares[63]).toBe('R')
  })

  it('пустые клетки — пустые строки', () => {
    const squares = fenPlacement(START)
    expect(squares[16]).toBe('')
    expect(squares[27]).toBe('')
    expect(squares[8]).toBe('p')
  })
})

describe('squareName', () => {
  it('переводит индекс клетки в алгебраическую запись', () => {
    expect(squareName(0)).toBe('a8')
    expect(squareName(4)).toBe('e8')
    expect(squareName(36)).toBe('e4')
    expect(squareName(63)).toBe('h1')
  })
})

describe('findLandedSquare', () => {
  it('находит клетку обычного хода', () => {
    const after = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1'
    expect(findLandedSquare(START, after)).toBe('e4')
  })

  it('находит клетку взятия', () => {
    const before = 'rnbqkbnr/pppppppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2'
    const after = 'rnbqkbnr/pppppppp/8/3P4/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2'
    expect(findLandedSquare(before, after)).toBe('d5')
  })

  it('находит клетку превращения', () => {
    const before = '8/4P3/8/8/8/8/4K2k/8 w - - 0 1'
    const after = '4Q3/8/8/8/8/8/4K2k/8 b - - 0 1'
    expect(findLandedSquare(before, after)).toBe('e8')
  })

  it('возвращает null при восстановлении партии (изменилось много клеток)', () => {
    const restored = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 4 4'
    expect(findLandedSquare(START, restored)).toBeNull()
  })

  it('возвращает null, когда позиция не изменилась', () => {
    expect(findLandedSquare(START, START)).toBeNull()
  })

  it('возвращает клетку приземления при взятии «епашта»', () => {
    const before = '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1'
    const after = '4k3/8/3P4/8/8/8/8/4K3 b - - 0 1'
    expect(findLandedSquare(before, after)).toBe('d6')
  })

  it('возвращает клетку короля при рокировке', () => {
    const before = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'
    const after = 'r3k2r/8/8/8/8/8/8/R4RK1 b Kq - 1 1'
    expect(findLandedSquare(before, after)).toBe('g1')
  })
})

describe('analyzeMove', () => {
  it('обычный ход — без взятия', () => {
    const after = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1'
    expect(analyzeMove(START, after)).toEqual({ landed: 'e4', from: 'e2', captured: null, castling: null })
  })

  it('взятие пешкой — captured совпадает с landed', () => {
    const before = 'rnbqkbnr/pppppppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2'
    const after = 'rnbqkbnr/pppppppp/8/3P4/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2'
    expect(analyzeMove(before, after)).toEqual({ landed: 'd5', from: 'e4', captured: 'd5', castling: null })
  })

  it('взятие чёрной фигуры — цвет считается по регистру FEN', () => {
    const before = '4k3/8/8/8/4n3/3P4/8/4K3 w - - 0 1'
    const after = '4k3/8/8/8/4P3/8/8/4K3 b - - 0 1'
    expect(analyzeMove(before, after)).toEqual({ landed: 'e4', from: 'd3', captured: 'e4', castling: null })
  })

  it('превращение со взятием — captured совпадает с landed', () => {
    const before = '4r2k/4P3/8/8/8/8/8/4K3 w - - 0 1'
    const after = '4Q2k/8/8/8/8/8/8/4K3 b - - 0 1'
    expect(analyzeMove(before, after)).toEqual({ landed: 'e8', from: 'e7', captured: 'e8', castling: null })
  })

  it('епашт белых — landed и captured на разных клетках', () => {
    // Белая пешка e5 снимает чёрную d5 и встаёт на d6.
    const before = '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1'
    const after = '4k3/8/3P4/8/8/8/8/4K3 b - - 0 1'
    expect(analyzeMove(before, after)).toEqual({ landed: 'd6', from: 'e5', captured: 'd5', castling: null })
  })

  it('епашт чёрных — landed и captured на разных клетках', () => {
    // Чёрная пешка d4 снимает белую e4 (только что проехавшую на e4)
    // и встаёт на e3.
    const before = '4k3/8/8/8/3pP3/8/8/4K3 b - e3 0 1'
    const after = '4k3/8/8/8/8/4p3/8/4K3 w - - 0 2'
    expect(analyzeMove(before, after)).toEqual({ landed: 'e3', from: 'd4', captured: 'e4', castling: null })
  })

  it('рокировка белых короткая — король g1, ладья f1', () => {
    const before = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'
    const after = 'r3k2r/8/8/8/8/8/8/R4RK1 b Kq - 1 1'
    expect(analyzeMove(before, after)).toEqual({
      landed: 'g1',
      from: 'e1',
      captured: null,
      castling: { king: 'g1', rook: 'f1' },
    })
  })

  it('рокировка белых длинная — король c1, ладья d1', () => {
    const before = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'
    const after = 'r3k2r/8/8/8/8/8/8/2KR3R b kq - 1 1'
    expect(analyzeMove(before, after)).toEqual({
      landed: 'c1',
      from: 'e1',
      captured: null,
      castling: { king: 'c1', rook: 'd1' },
    })
  })

  it('рокировка чёрных короткая — король g8, ладья f8', () => {
    const before = 'r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1'
    const after = 'r4rk1/8/8/8/8/8/8/R3K2R w KQ - 1 1'
    expect(analyzeMove(before, after)).toEqual({
      landed: 'g8',
      from: 'e8',
      captured: null,
      castling: { king: 'g8', rook: 'f8' },
    })
  })

  it('рокировка чёрных длинная — король c8, ладья d8', () => {
    const before = 'r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1'
    const after = '2kr3r/8/8/8/8/8/8/R3K2R w KQ - 1 1'
    expect(analyzeMove(before, after)).toEqual({
      landed: 'c8',
      from: 'e8',
      captured: null,
      castling: { king: 'c8', rook: 'd8' },
    })
  })

  it('четыре клетки, но это не рокировка (фигуры не с e-вертикали) — null', () => {
    // Ладьи переставились на соседние клетки, король не двигался.
    const before = '4k3/8/8/8/8/8/8/R3K2R w - - 0 1'
    const after = '4k3/8/8/8/8/8/8/1R2K1R1 w - - 0 1'
    expect(analyzeMove(before, after)).toBeNull()
  })

  it('четыре клетки, но король шагнул не на две клетки от e — null', () => {
    // D-вертикаль: геометрия рокировки не сходится.
    const before = '4k3/8/8/8/8/8/8/3QK2R w - - 0 1'
    const after = '4k3/8/8/8/8/8/8/3R1K2 w - - 0 1'
    expect(analyzeMove(before, after)).toBeNull()
  })

  it('восстановление партии — null', () => {
    const restored = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 4 4'
    expect(analyzeMove(START, restored)).toBeNull()
  })

  it('трёхклеточное изменение, где снята не пешка — null (не епашт)', () => {
    // Три клетки изменились, но жертва — не пешка: это не епашт.
    const before = '4k3/8/8/3n4/4P3/8/8/4K3 w - - 0 1'
    const after = '4k3/8/3P4/8/8/8/8/4K3 b - - 0 1'
    expect(analyzeMove(before, after)).toBeNull()
  })

  it('позиция не изменилась — null', () => {
    expect(analyzeMove(START, START)).toBeNull()
  })
})

describe('moveEffects', () => {
  it('ход на одно поле — стандартная пыль из-под ноги', () => {
    expect(moveEffects({ landed: 'e3', from: 'e2', captured: null, castling: null }))
      .toEqual([{ square: 'e3', kind: 'dust' }])
  })

  it('двойной шаг пешки (2 клетки) — прыжковая пыль', () => {
    expect(moveEffects({ landed: 'e4', from: 'e2', captured: null, castling: null }))
      .toEqual([{ square: 'e4', kind: 'jump' }])
  })

  it('конь (L-ход, 2 клетки) — прыжковая пыль', () => {
    expect(moveEffects({ landed: 'c3', from: 'b1', captured: null, castling: null }))
      .toEqual([{ square: 'c3', kind: 'jump' }])
  })

  it('длинный ход слона — прыжковая пыль', () => {
    expect(moveEffects({ landed: 'e5', from: 'c1', captured: null, castling: null }))
      .toEqual([{ square: 'e5', kind: 'jump' }])
  })

  it('обычное взятие — только кровь (кровь закрывает пыль)', () => {
    expect(moveEffects({ landed: 'd5', from: 'e4', captured: 'd5', castling: null }))
      .toEqual([{ square: 'd5', kind: 'blood' }])
  })

  it('епашт (одно поле) — обычная пыль при приземлении и кровь на снятой', () => {
    expect(moveEffects({ landed: 'd6', from: 'e5', captured: 'd5', castling: null })).toEqual([
      { square: 'd6', kind: 'dust' },
      { square: 'd5', kind: 'blood' },
    ])
  })

  it('рокировка — телепорт на клетках короля и ладьи, пыли нет', () => {
    expect(moveEffects({
      landed: 'g1', from: 'e1', captured: null,
      castling: { king: 'g1', rook: 'f1' },
    })).toEqual([
      { square: 'g1', kind: 'teleport' },
      { square: 'f1', kind: 'teleport' },
    ])
  })
})
