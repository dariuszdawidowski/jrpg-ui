import { getLayer, registerInputTarget, unregisterInputTarget } from './jrpg-ui'
import type { InputTarget } from './jrpg-ui'

/** Initial dimensions and accessible title for a modal menu window. */
export interface WindowOptions {
  /** Visible title and accessible name. */
  title: string
  /** Outer width in CSS pixels, capped by the available viewport. */
  width: number
  /** Outer height in CSS pixels, capped by the available viewport. */
  height: number
  /** Localized label for the close button. Defaults to "Close". */
  closeLabel?: string
  /** UI layer container for theme inheritance. Defaults to configure() or document.body. */
  root?: HTMLElement
}

export interface WindowHandle {
  /** Closes the window and removes its content from the document. */
  close(): void
  /** Resolves after the window closes by any supported mechanism. */
  readonly closed: Promise<void>
}

let activeWindow: WindowHandle | undefined

/**
 * Presents an HTML element in a centered modal window. The supplied element is
 * moved into the window. Opening another window closes the previous one.
 * The native modal isolates background focus and pointer input.
 *
 * @throws RangeError if either dimension is not finite and positive.
 */
export function showWindow(content: HTMLElement, options: WindowOptions): WindowHandle {
  const { title, width, height, closeLabel = 'Close', root } = options
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new RangeError('Window dimensions must be finite and positive')
  }

  const layer = getLayer(root)
  const dialog = document.createElement('dialog')
  dialog.className = 'jrpg-window'
  dialog.setAttribute('aria-label', title)
  dialog.style.width = `${width}px`
  dialog.style.height = `${height}px`

  const header = document.createElement('header')
  header.className = 'jrpg-window-header'
  const heading = document.createElement('h2')
  heading.className = 'jrpg-window-title'
  heading.textContent = title
  const closeButton = document.createElement('button')
  closeButton.className = 'jrpg-window-close'
  closeButton.type = 'button'
  closeButton.setAttribute('aria-label', closeLabel)
  closeButton.textContent = '×'
  header.append(heading, closeButton)
  const body = document.createElement('div')
  body.className = 'jrpg-window-content'
  dialog.append(header, body)

  let resolveClosed: (() => void) | undefined
  const closed = new Promise<void>(resolve => { resolveClosed = resolve })
  const target: InputTarget = {
    onAction(action) {
      if (action !== 'cancel') return false
      close()
      return true
    },
  }
  const handle: WindowHandle = { close, closed }

  function close(): void {
    if (activeWindow !== handle) return
    activeWindow = undefined
    unregisterInputTarget('window', target)
    if (dialog.open) dialog.close()
    dialog.remove()
    resolveClosed?.()
  }

  activeWindow?.close()
  dialog.addEventListener('close', close)
  dialog.addEventListener('cancel', event => {
    event.preventDefault()
    close()
  })
  closeButton.addEventListener('click', close)
  body.append(content)
  layer.append(dialog)
  activeWindow = handle
  registerInputTarget('window', target)
  try {
    dialog.showModal()
  } catch (error) {
    close()
    throw error
  }
  return handle
}
