import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, cleanup } from '@testing-library/react'
import MoveSplash from '@/components/board/MoveSplash'

describe('MoveSplash', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('показывает кровь только после задержки (пока фигура ещё переезжает)', () => {
    render(<MoveSplash delay={200} duration={500} />)

    expect(screen.queryByTestId('move-splash')).toBeNull()

    act(() => {
      vi.advanceTimersByTime(200)
    })

    expect(screen.getByTestId('move-splash')).toBeInTheDocument()
  })

  it('убирает эффект из DOM после отыгрыша', () => {
    render(<MoveSplash delay={200} duration={500} />)

    act(() => {
      vi.advanceTimersByTime(200)
    })
    expect(screen.getByTestId('move-splash')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(500)
    })
    expect(screen.queryByTestId('move-splash')).toBeNull()
  })

  it('эффект не перехватывает клики по доске', () => {
    render(<MoveSplash delay={0} duration={500} />)

    act(() => {
      vi.advanceTimersByTime(0)
    })

    expect(screen.getByTestId('move-splash').parentElement).toHaveClass('pointer-events-none')
  })

  it('использует гифку LargeBloodSplash', () => {
    render(<MoveSplash delay={0} duration={500} />)

    act(() => {
      vi.advanceTimersByTime(0)
    })

    expect(screen.getByTestId('move-splash')).toHaveAttribute(
      'src',
      expect.stringContaining('LargeBloodSplash.gif')
    )
  })
})
