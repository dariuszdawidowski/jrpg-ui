import { configure, createMarker, showBubble, showChoices, showWindow } from '../src/index'

const game = document.querySelector<HTMLElement>('#game')
if (!game) throw new Error('Playground: missing #game container')

configure({ root: game, cps: 35 })

const jordan = document.querySelector<HTMLElement>('#marker-talk')
const ela = document.querySelector<HTMLElement>('#marker-quest')
const sam = document.querySelector<HTMLElement>('#marker-turn-in')
const position = document.querySelector<HTMLInputElement>('#marker-position')
if (jordan && ela && sam && position) {
  const talk = createMarker('talk', { anchor: jordan, label: 'Jordan wants to talk' })
  const quest = createMarker('quest-available', { anchor: ela, label: 'Ela has a quest' })
  const turnIn = createMarker('quest-turn-in', { anchor: sam, label: 'Turn in a quest to Sam' })

  const resize = new ResizeObserver(() => {
    talk.setAnchor(jordan)
    quest.setAnchor(ela)
    turnIn.setAnchor(sam)
  })
  resize.observe(game)

  position.addEventListener('input', () => {
    ela.style.transform = `translateX(${position.valueAsNumber}px)`
    quest.setAnchor(ela)
  })

  let ready = false
  document.querySelector('#change-marker')?.addEventListener('click', () => {
    ready = !ready
    quest.setKind(ready ? 'quest-turn-in' : 'quest-available', ready ? 'Turn in a quest to Ela' : 'Ela has a quest')
  })
}

/** Reports unexpected failures while treating replaced dialogs as normal. */
function run(task: Promise<unknown>): void {
  task.catch((error: unknown) => {
    if (error instanceof DOMException && error.name === 'AbortError') return
    console.error(error)
  })
}

const SHORT_TEXT = 'The old lamp flickers.\nSomewhere below, a door creaks open.'

const LONG_TEXT = [
  'The old lamp flickers.',
  'Somewhere below, a door creaks open.',
  'You count the steps as you descend: ten, twenty, thirty —',
  'the air grows colder with each one, and the walls press closer.',
  'At the bottom, a corridor stretches into darkness.',
  'A single candle burns at its far end, though no one is holding it.',
  'You feel, more than hear, something breathing in the dark.',
  'Then the candle goes out, and the breathing stops.',
].join('\n')

document.querySelector('#window-small')?.addEventListener('click', () => {
  const items = document.createElement('ul')
  for (const name of ['Map', 'House key', 'Cassette']) {
    const item = document.createElement('li')
    item.textContent = name
    items.append(item)
  }
  showWindow(items, { title: 'Items', width: 280, height: 224 })
})

document.querySelector('#window-wide')?.addEventListener('click', () => {
  const journal = document.createElement('pre')
  journal.style.whiteSpace = 'pre-wrap'
  journal.textContent = LONG_TEXT
  showWindow(journal, { title: 'Journal', width: 560, height: 320 })
})

document.querySelector('#bubble-short')?.addEventListener('click', () => {
  run(
    showBubble(SHORT_TEXT, {
      speaker: 'Narrator',
      anchor: { x: game.clientWidth / 2, y: game.clientHeight / 2 },
    }),
  )
})

document.querySelector('#bubble-long')?.addEventListener('click', () => {
  run(
    showBubble(LONG_TEXT, {
      speaker: 'Narrator',
      anchor: { x: game.clientWidth / 2, y: game.clientHeight / 2 },
    }),
  )
})

document.querySelector('#choices')?.addEventListener('click', () => {
  run(
    (async () => {
      const answer = await showChoices(
        [
          { label: 'Open the door', value: 'open' },
          { label: 'Listen closely', value: 'listen' },
          { label: 'Leave it alone', value: 'leave', disabled: true },
        ],
        { position: 'bottom-center', cancelValue: 'cancel' },
      )
      await showBubble(`You chose: ${answer}.`, { waitForInput: false })
    })(),
  )
})
