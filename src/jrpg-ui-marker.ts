import { div, getLayer, resolveAnchor } from './jrpg-ui'
import type { Anchor } from './jrpg-ui'

/** The interaction indicated by a marker above a character. */
export type MarkerKind = 'talk' | 'quest-available' | 'quest-turn-in'

/** A marker owned by the host for the lifetime of one character or scene. */
export interface Marker {
  /** Changes the symbol and optionally supplies a localized accessible label. */
  setKind(kind: MarkerKind, label?: string): void
  /** Repositions the marker. Pass null to hide it until the next anchor update. */
  setAnchor(anchor: Anchor | null): void
  /** Removes the marker permanently. Safe to call again during scene cleanup. */
  remove(): void
}

export interface MarkerOptions {
  /** Character element or head position in layer-relative CSS pixels. Null starts hidden. */
  anchor: Anchor | null
  /** Localized accessible label for the initial kind. */
  label?: string
  /** UI layer container. Defaults to configure() or document.body. */
  root?: HTMLElement
}

const appearances: Record<MarkerKind, { symbol: string; label: string }> = {
  talk: { symbol: '…', label: 'Wants to talk' },
  'quest-available': { symbol: '!', label: 'Quest available' },
  'quest-turn-in': { symbol: '?', label: 'Quest ready to turn in' },
}

/**
 * Mounts a passive marker in the shared UI layer. Each call creates an
 * independent marker and does not participate in dialogue input routing.
 * Update the anchor after the host moves the character or camera.
 */
export function createMarker(kind: MarkerKind, options: MarkerOptions): Marker {
  const layer = getLayer(options.root)
  const element = div('jrpg-marker')
  element.setAttribute('role', 'img')

  const marker: Marker = {
    setKind(nextKind, label = appearances[nextKind].label) {
      element.dataset.kind = nextKind
      element.textContent = appearances[nextKind].symbol
      element.setAttribute('aria-label', label)
    },
    setAnchor(anchor) {
      element.hidden = anchor === null || (anchor instanceof HTMLElement && !anchor.isConnected)
      if (anchor === null || element.hidden) return

      const { x, yTop } = resolveAnchor(anchor, layer)
      element.style.transform = `translate(${Math.round(x)}px, ${Math.round(yTop)}px) translate(-50%, -100%)`
    },
    remove() {
      element.remove()
    },
  }

  layer.prepend(element)
  marker.setKind(kind, options.label)
  marker.setAnchor(options.anchor)
  return marker
}
