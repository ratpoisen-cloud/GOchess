import { describe, it, expect } from 'vitest'
import {
  SpellChessEngine,
  MAX_MANA,
  INITIAL_MANA,
  MANA_COSTS,
} from '../spellChessEngine'
import { canCastSpell, executeSpell } from '../spellCoordinator'

describe('SpellChessEngine: Mana Economy', () => {
  it('initializes with White having 1 mana and Black having 2 mana', () => {
    const engine = new SpellChessEngine()
    expect(engine.spellState.mana.w).toBe(1)
    expect(engine.spellState.mana.b).toBe(2)
  })

  it('prevents White from casting Jump on Turn 1 due to insufficient mana', () => {
    const engine = new SpellChessEngine()
    // Jump costs 2 mana, white has 1
    expect(engine.spellState.mana.w).toBe(1)
    expect(MANA_COSTS.jump).toBe(2)
    const check = canCastSpell(engine, 'jump', 'w')
    expect(check.ok).toBe(false)
    expect(check.reason).toBe('insufficient_mana')
    expect(engine.castJump('e2')).toBe(false)
  })

  it('grants +1 mana at the start of each player turn', () => {
    const engine = new SpellChessEngine()
    // White turn 1: 1 mana
    expect(engine.spellState.mana.w).toBe(1)

    // White moves e2 -> e4
    engine.move({ from: 'e2', to: 'e4' })
    // Black turn begins: 2 initial + 1 turn start = 3 mana
    expect(engine.turn()).toBe('b')
    expect(engine.spellState.mana.b).toBe(3)

    // Black moves e7 -> e5
    engine.move({ from: 'e7', to: 'e5' })
    // White turn 2 begins: 1 initial + 1 turn start = 2 mana
    expect(engine.turn()).toBe('w')
    expect(engine.spellState.mana.w).toBe(2)
    // Now White can afford Jump!
    expect(canCastSpell(engine, 'jump', 'w').ok).toBe(true)
  })

  it('harvests extra mana upon captures based on piece value', () => {
    // Setup a position where white pawn can capture black queen
    // FEN with white pawn on e4, black queen on d5
    const engine = new SpellChessEngine('rnb1kbnr/ppp1pppp/8/3q4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1')
    engine.spellState.mana = { w: 2, b: 2 }

    // White captures black queen (e4xd5) -> +3 mana for Queen harvest
    engine.move({ from: 'e4', to: 'd5' })
    // White mana: 2 + 3 = 5
    expect(engine.spellState.mana.w).toBe(5)
  })

  it('caps mana at MAX_MANA (10)', () => {
    const engine = new SpellChessEngine()
    engine.spellState.mana.w = 9
    // Move and capture queen for +3
    const customEngine = new SpellChessEngine('rnb1kbnr/ppp1pppp/8/3q4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1')
    customEngine.spellState.mana = { w: 9, b: 2 }
    customEngine.move({ from: 'e4', to: 'd5' })
    expect(customEngine.spellState.mana.w).toBe(MAX_MANA)
  })
})

describe('SpellChessEngine: Barricade and Chain Lightning', () => {
  it('casts Barricade on an empty square to block sliding piece movement', () => {
    // White rook on a1, target on a3
    const engine = new SpellChessEngine('7k/8/8/8/8/8/8/R3K3 w - - 0 1')
    engine.spellState.halfMoveCount = 10 // Turn 6 -> Tier 2 unlocked
    engine.spellState.mana.w = 5

    // Before barricade: rook moves through a2, a3, a4...
    expect(engine.moves({ square: 'a1' })).toContain('a4')

    // Cast Barricade on a3
    const result = executeSpell(engine, { spell: 'barricade', target: 'a3' })
    expect(result.success).toBe(true)
    expect(engine.spellState.impassableSquares['a3']).toBeGreaterThan(engine.halfMoveCount)

    // After barricade: rook blocked at a3, cannot reach a4
    expect(engine.moves({ square: 'a1' })).toContain('a2')
    expect(engine.moves({ square: 'a1' })).not.toContain('a3')
    expect(engine.moves({ square: 'a1' })).not.toContain('a4')
  })

  it('casts Chain Lightning to eliminate target and adjacent orthogonal enemy', () => {
    // Black pawn on d5, black knight on d6 (orthogonal neighbor)
    const engine = new SpellChessEngine('7k/8/3n4/3p4/8/8/8/4K3 w - - 0 1')
    engine.spellState.halfMoveCount = 14 // Tier 3 unlocked (SPELL_UNLOCK=13)
    engine.spellState.mana.w = 5

    expect(engine.getPiece('d5')).not.toBeNull()
    expect(engine.getPiece('d6')).not.toBeNull()

    // Cast Chain Lightning on d5
    const result = executeSpell(engine, { spell: 'chainLightning', target: 'd5' })
    expect(result.success).toBe(true)
    expect(result.isTerminal).toBe(true)

    // Both d5 and d6 destroyed
    expect(engine.getPiece('d5')).toBeNull()
    expect(engine.getPiece('d6')).toBeNull()
  })

  it('Chain Lightning never harms Kings', () => {
    // Black king on e8, black pawn on e7
    const engine = new SpellChessEngine('4k3/4p3/8/8/8/8/8/4K3 w - - 0 1')
    engine.spellState.halfMoveCount = 14
    engine.spellState.mana.w = 5

    // Cast Chain Lightning on e7
    const result = executeSpell(engine, { spell: 'chainLightning', target: 'e7' })
    expect(result.success).toBe(true)

    // e7 is gone, king on e8 survives!
    expect(engine.getPiece('e7')).toBeNull()
    expect(engine.getPiece('e8')?.type).toBe('k')
  })
})

describe('SpellChessEngine: Polished Divine Grace and Shadow Grave', () => {
  it('Divine Grace applies holy blessing that shields against blast explosions', () => {
    // White king on e1, white rook on e4
    const engine = new SpellChessEngine('7k/8/8/8/4R3/8/8/4K3 w - - 0 1')
    engine.spellState.halfMoveCount = 26 // Unlocks at 25
    engine.spellState.mana.w = 5

    // Cast Divine Grace on e4
    expect(engine.castDivineGrace('e4')).toBe(true)
    expect(engine.spellState.blessedSquares['e4']).toBeGreaterThan(engine.halfMoveCount)

    // Trigger blast mine at d4 (which hits e4)
    engine.triggerBlastExplosion('d4')

    // Rook on e4 is shielded by blessing and survives!
    expect(engine.getPiece('e4')).not.toBeNull()
  })

  it('Shadow Grave deterministically destroys least valuable adjacent enemy without RNG', () => {
    // Black bishop on d5, adjacent enemy white pawn on d4 and white queen on e5
    // Black casts Shadow Grave
    const engine = new SpellChessEngine('4k3/8/8/3bq3/3P4/8/8/4K3 b - - 0 1')
    engine.spellState.halfMoveCount = 26 // Unlocks at 25
    engine.spellState.mana.b = 5

    // Black sacrifices bishop on d5
    expect(engine.castShadowGrave('d5')).toBe(true)

    // Deterministic selection: White pawn on d4 is destroyed, White queen on e5 is spared
    expect(engine.getPiece('d5')).toBeNull()
    expect(engine.getPiece('d4')).toBeNull()
    expect(engine.getPiece('e5')?.type).toBe('q')
  })
})
