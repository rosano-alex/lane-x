
import { describe, it, expect, vi } from 'vitest'
import { EffectNode } from '../effect'
import { PulseNode } from '../pulse'
import { NodeFlags } from '../node'
import { setObserver, activeObserver } from '../context'

describe('EffectNode', () => {

  it('runs fn immediately on construction', () => {
    const fn = vi.fn()
    new EffectNode(fn)
    expect(fn).toHaveBeenCalledOnce()
  })

  it('tracks pulse dependencies during construction', () => {
    const p = new PulseNode(10)
    const fn = vi.fn(() => { p.get() })
    const effect = new EffectNode(fn)
    expect(p.observers).toContain(effect)
  })

  it('mark() sets QUEUED flag', async () => {
    const fn = vi.fn()
    const effect = new EffectNode(fn)
    fn.mockClear()

    effect.mark()
    expect(effect.flags & NodeFlags.QUEUED).toBeTruthy()
  })

  it('run() clears DIRTY and QUEUED flags', () => {
    const effect = new EffectNode(() => { })
    effect.flags = NodeFlags.DIRTY | NodeFlags.QUEUED
    effect.run()
    expect(effect.flags & NodeFlags.DIRTY).toBeFalsy()
    expect(effect.flags & NodeFlags.QUEUED).toBeFalsy()
  })

  it('run() restores observer context on throw (try/finally)', () => {
    const effect = new EffectNode(() => { })

    effect.fn = () => { throw new Error('boom') }

    const sentinel = { lane: 2, flags: NodeFlags.CLEAN, mark() { }, run() { } }
    setObserver(sentinel)

    expect(() => effect.run()).toThrow('boom')

    expect(activeObserver).toBe(sentinel)
    setObserver(null)
  })

  it('dispose() prevents mark() from scheduling', () => {
    const fn = vi.fn()
    const effect = new EffectNode(fn)
    fn.mockClear()

    effect.dispose()
    effect.mark()

    expect(effect.flags & NodeFlags.DISPOSED).toBeTruthy()
    expect(effect.flags & NodeFlags.QUEUED).toBeFalsy()
  })

  it('dispose() prevents run() from executing', () => {
    const fn = vi.fn()
    const effect = new EffectNode(fn)
    fn.mockClear()

    effect.dispose()
    effect.run()

    expect(fn).not.toHaveBeenCalled()
  })

  it('mark() is idempotent when already QUEUED', () => {
    const fn = vi.fn()
    const effect = new EffectNode(fn)
    fn.mockClear()

    effect.mark()
    const flagsAfterFirst = effect.flags
    effect.mark()
    expect(effect.flags).toBe(flagsAfterFirst)
  })

  it('handles multiple pulse dependencies', async () => {
    const a = new PulseNode(1)
    const b = new PulseNode(2)
    let sum = 0
    new EffectNode(() => {
      sum = a.get() + b.get()
    })

    expect(sum).toBe(3)

    a.set(10)
    await new Promise(r => queueMicrotask(r as unknown as () => void))
    expect(sum).toBe(12)

    b.set(20)
    await new Promise(w => queueMicrotask(w as unknown as () => void))
    expect(sum).toBe(30)
  })
})
