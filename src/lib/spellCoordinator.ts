import {
  type SpellChessEngine,
  type SpellName,
  type PieceType,
  FREE_ACTIONS,
  TERMINAL_ACTIONS,
  MANA_COSTS,
  SPELL_UNLOCK,
} from './spellChessEngine'
import type { Color } from '@/types'

export interface SpellActionRequest {
  spell: SpellName
  target?: string
  secondTarget?: string
  promotionType?: PieceType
}

export interface SpellActionResult {
  success: boolean
  isTerminal: boolean
  isFree: boolean
  reason?: string
}

/**
 * Validates whether the given spell can be cast by player of specified color.
 */
export function canCastSpell(
  engine: SpellChessEngine,
  spell: SpellName,
  color: Color = engine.turn(),
  hasCastFreeThisTurn = false
): { ok: boolean; reason?: string } {
  const isFree = FREE_ACTIONS.includes(spell)
  if (isFree && hasCastFreeThisTurn) {
    return { ok: false, reason: 'already_cast_free' }
  }

  const cost = MANA_COSTS[spell] ?? 2
  const currentMana = engine.spellState.mana?.[color] ?? 0
  if (currentMana < cost) {
    return { ok: false, reason: 'insufficient_mana' }
  }

  const turnNum = engine.getTurnNumber()
  if (turnNum < SPELL_UNLOCK[spell]) {
    return { ok: false, reason: 'spell_locked' }
  }

  if (spell === 'divineGrace' && color !== 'w') {
    return { ok: false, reason: 'color_restricted' }
  }

  if ((spell === 'shadowGrave' || spell === 'mirage') && color !== 'b') {
    return { ok: false, reason: 'color_restricted' }
  }

  return { ok: true }
}

/**
 * Unified executor for any spell action across Local, Online and Bot modes.
 */
export function executeSpell(
  engine: SpellChessEngine,
  req: SpellActionRequest
): SpellActionResult {
  const { spell, target, secondTarget, promotionType } = req
  const isFree = FREE_ACTIONS.includes(spell)
  const isTerminal = TERMINAL_ACTIONS.includes(spell)

  let success = false

  switch (spell) {
    case 'jump':
      success = !!target && engine.castJump(target)
      break
    case 'shield':
      success = !!target && engine.castShield(target)
      break
    case 'portal':
      success = !!target && !!secondTarget && engine.castPortal(target, secondTarget)
      break
    case 'barricade':
      success = !!target && engine.castBarricade(target)
      break
    case 'freeze':
      success = !!target && engine.castFreeze(target)
      break
    case 'blast':
      success = !!target && engine.castBlast(target)
      break
    case 'berserk':
      success = !!target && !!promotionType && engine.castBerserk(target, promotionType)
      break
    case 'divineGrace':
      success = !!target && engine.castDivineGrace(target)
      break
    case 'shadowGrave':
      success = !!target && engine.castShadowGrave(target, secondTarget)
      break
    case 'mirage':
      success = !!target && !!secondTarget && engine.castMirage(target, secondTarget)
      break
    case 'chainLightning':
      success = !!target && engine.castChainLightning(target)
      break
  }

  return {
    success,
    isTerminal,
    isFree,
    reason: success ? undefined : 'execution_failed',
  }
}
