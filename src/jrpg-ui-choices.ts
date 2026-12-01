/**
 * jrpg-ui-choices
 *
 * Answer selection panels rendered as an HTML overlay on top of the game (canvas).
 * Their appearance lives in jrpg-ui-choices.css.
 */
import {
  abortError,
  clamp,
  div,
  ensureInputListeners,
  getConfig,
  getLayer,
  registerInputTarget,
  unregisterInputTarget,
} from './jrpg-ui'
import type { Action } from './jrpg-ui'

export interface Choice<T> {
  label: string
  value: T
  /** Visible but not selectable. */
  disabled?: boolean
}

export interface ChoicesOptions<T> {
  position?: 'bottom-right' | 'bottom-left' | 'bottom-center' | 'center'
  /** Which option is selected initially (defaults to the first enabled one). */
  initialIndex?: number
  /** If provided, Escape / "cancel" returns this value. Without it, cancellation is disabled. */
  cancelValue?: T
  /** How many ms after the options appear to ignore confirmation (protects against accidental clicks). */
  inputDelay?: number
  /** Feedback delay after a quick touch tap; defaults to 0 ms. Holds lasting at least this long and other inputs confirm immediately. */
  touchConfirmDelayMs?: number
  signal?: AbortSignal
  root?: HTMLElement
}

interface ChoicesState {
  onAction(action: Action): boolean
  abort(reason: unknown): void
}

let choicesState: ChoicesState | null = null
let uid = 0

/**
 * Shows a list of answers and returns the `value` of the selected option.
 * Controls: arrows/W-S, Enter/Space/Z, Escape/X (only with cancelValue), mouse, touch, sendInput().
 */
export function showChoices<T>(choices: Choice<T>[], options: ChoicesOptions<T> = {}): Promise<T> {
  if (!choices.some((c) => !c.disabled)) {
    return Promise.reject(new Error('showChoices: at least one enabled option is required'))
  }
  const { position = 'bottom-right', signal } = options
  if (signal?.aborted) return Promise.reject(abortError(signal))

  ensureInputListeners()
  choicesState?.abort(new DOMException('Replaced by a new choice', 'AbortError'))

  const hasCancel = 'cancelValue' in options
  const inputDelay = options.inputDelay ?? getConfig().inputDelay
  const layer = getLayer(options.root)
  const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
  const id = `jrpg-${++uid}`

  // ── DOM ──
  const box = div(`jrpg-choices jrpg-choices--${position}`)
  const list = div('jrpg-list')
  list.setAttribute('role', 'listbox')
  list.tabIndex = -1
  box.append(list)

  const items = choices.map((c, i) => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.id = `${id}-${i}`
    btn.className = 'jrpg-choice'
    btn.tabIndex = -1; // we handle navigation ourselves; the list keeps focus
    btn.setAttribute('role', 'option')
    btn.textContent = c.label
    if (c.disabled) {
      btn.classList.add('jrpg-disabled')
      btn.setAttribute('aria-disabled', 'true')
    }
    list.append(btn)
    return btn
  })

  layer.append(box)
  list.focus({ preventScroll: true })

  return new Promise<T>((resolve, reject) => {
    const readyAt = performance.now() + inputDelay
    let settled = false
    let confirming = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let touch: { id: number, scrollTop: number, startedAt: number } | null = null
    let ignoreClickUntil = 0
    const events = new AbortController()
    let index = clamp(options.initialIndex ?? 0, 0, choices.length - 1)

    const select = (i: number, scroll = true) => {
      index = i
      items.forEach((b, j) => {
        b.classList.toggle('jrpg-selected', j === i)
        b.setAttribute('aria-selected', String(j === i))
      })
      list.setAttribute('aria-activedescendant', items[i].id)

      // Manual list scrolling (scrollIntoView could scroll the whole layer).
      const b = items[i]
      if (!scroll) return
      if (b.offsetTop < list.scrollTop) list.scrollTop = b.offsetTop
      else if (b.offsetTop + b.offsetHeight > list.scrollTop + list.clientHeight) {
        list.scrollTop = b.offsetTop + b.offsetHeight - list.clientHeight
      }
    }

    const move = (dir: 1 | -1) => {
      let i = index
      for (let k = 0; k < choices.length; k++) {
        i = (i + dir + choices.length) % choices.length
        if (!choices[i].disabled) {
          select(i)
          return
        }
      }
    }

    const cleanup = () => {
      clearTimeout(timer)
      events.abort()
      signal?.removeEventListener('abort', onAbort)
      box.remove()
      unregisterInputTarget('choices', state)
      if (choicesState === state) choicesState = null
      prevFocus?.focus?.({ preventScroll: true })
    }
    const finish = (value: T) => {
      if (settled) return
      settled = true
      cleanup()
      resolve(value)
    }
    const abort = (reason: unknown) => {
      if (settled) return
      settled = true
      cleanup()
      reject(reason)
    }
    const onAbort = () => abort(abortError(signal))

    const state: ChoicesState = {
      onAction(action) {
        if (confirming || touch) return true
        switch (action) {
          case 'up':
            move(-1)
            return true
          case 'down':
            move(1)
            return true
          case 'confirm':
            if (performance.now() >= readyAt) finish(choices[index].value)
            return true
          case 'cancel':
            if (!hasCancel) return false
            finish(options.cancelValue as T)
            return true
        }
      },
      abort,
    }

    items.forEach((btn, i) => {
      btn.addEventListener('click', (event) => {
        if (confirming || settled || performance.now() < ignoreClickUntil || (event as PointerEvent).pointerType === 'touch') return
        if (performance.now() >= readyAt && !choices[i].disabled) finish(choices[i].value)
      })
      // Mouse hover remains independent of touch tracking.
      btn.addEventListener('pointerenter', (e) => {
        if (!confirming && !touch && e.pointerType === 'mouse' && !choices[i].disabled) select(i)
      })
    })

    // Let native vertical panning cancel a gesture rather than confirming after scrolling.
    const hitChoice = (event: PointerEvent): number => {
      const target = document.elementFromPoint(event.clientX, event.clientY)
      return items.findIndex(item => item === target || (target !== null && item.contains(target)))
    }
    box.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'touch' || touch || confirming || settled) return
      ignoreClickUntil = performance.now() + 1000
      if (!event.isPrimary) return
      touch = { id: event.pointerId, scrollTop: list.scrollTop, startedAt: performance.now() }
      const selected = hitChoice(event)
      if (selected >= 0 && !choices[selected].disabled) select(selected, false)
    }, { signal: events.signal })
    document.addEventListener('pointermove', event => {
      if (event.pointerId !== touch?.id || confirming) return
      const selected = hitChoice(event)
      if (selected >= 0 && !choices[selected].disabled) select(selected, false)
    }, { signal: events.signal })
    document.addEventListener('pointerup', event => {
      if (event.pointerId !== touch?.id) return
      const heldMs = performance.now() - touch.startedAt
      const scrolled = Math.abs(list.scrollTop - touch.scrollTop) > 1
      touch = null
      ignoreClickUntil = performance.now() + 1000
      const selected = hitChoice(event)
      if (scrolled || selected < 0 || choices[selected].disabled || performance.now() < readyAt) return
      select(selected, false)
      confirming = true
      box.classList.add('jrpg-confirming')
      list.setAttribute('aria-busy', 'true')
      const delay = options.touchConfirmDelayMs ?? 0
      if (delay > 0 && Number.isFinite(delay) && heldMs < delay) timer = setTimeout(() => finish(choices[selected].value), delay)
      else finish(choices[selected].value)
    }, { signal: events.signal })
    document.addEventListener('pointercancel', event => {
      if (event.pointerId !== touch?.id) return
      touch = null
      ignoreClickUntil = performance.now() + 1000
    }, { signal: events.signal })

    choicesState = state
    registerInputTarget('choices', state)
    signal?.addEventListener('abort', onAbort, { once: true })
    select(index)
    if (choices[index].disabled) move(1)
  })
}
