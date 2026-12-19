import {createWorld as createLegacyWorld} from './world-legacy.mjs'
import {createEstate} from './estate/controller.mjs'
import {confirmedBeds} from './estate/demo-state.mjs'

const valid = (id, min, max) => Number.isInteger(id) && id >= min && id <= max

// Keep one renderer and one set of input handlers on the shared game canvas.
// This adapter selects plots only. The panel still owns all wallet actions.
export function createWorld(canvas, art, onPick = () => {}) {
  let active = null, indoor = false, disposed = false

  function setIndoor(value) {
    if (value === indoor) return
    indoor = value
    onPick('indoor', value)
  }
  function pause() {
    const previous = active
    active = null
    previous?.engine?.dispose()
    setIndoor(false)
    canvas.style.cursor = ''
  }
  function legacy(snapshot, fallbackKey = null) {
    if (!active?.legacy || active.fallbackKey !== fallbackKey) {
      pause()
      const entry = active = {legacy: true, fallbackKey}
      entry.engine = createLegacyWorld(canvas, art, (kind, value) => {
        if (active !== entry) return
        if (kind === 'indoor') setIndoor(value)
        else onPick(kind, value)
      })
    }
    active.engine.update(snapshot)
  }
  function sync(entry) {
    const {data, plot} = entry.snapshot
    entry.engine.state.beds = confirmedBeds(data?.plots)
    entry.engine.state.selected = valid(plot, 0, 8) ? plot : -1
  }
  function update(snapshot) {
    if (disposed) return
    const {account, tab, equipment: e} = snapshot ?? {}
    if (!account || tab !== 'farm' || !valid(e?.farm, 2000, 2002) ||
        typeof globalThis.Image?.prototype?.decode !== 'function') {
      return legacy(snapshot)
    }
    const region = e.farm - 2000
    const house = valid(e.house, 1000, 1002) ? e.house - 1000 : -1
    const character = valid(e.character, 0, 12) ? e.character : -1
    const key = [account, region, house, character].join('/')
    if (active?.fallbackKey === key) return legacy(snapshot, key)
    if (active?.key === key) {
      // Polling, selection and wallet refreshes must not reset a route or room.
      active.snapshot = snapshot
      sync(active)
      return
    }
    pause()
    const entry = active = {key, snapshot, ready: false}
    function fallback(error) {
      if (active !== entry) return
      console.warn('Unable to load farm artwork. Using the original map.', error)
      legacy(entry.snapshot, key)
    }
    try {
      entry.engine = createEstate(canvas, {
        onAction(hit) {
          if (active === entry && entry.ready && hit?.kind === 'plot' && valid(hit.plot, 0, 8)) {
            onPick('plot', hit.plot)
          }
        },
        onIndoor(value) { if (active === entry) setIndoor(value) },
        onError: fallback
      })
      sync(entry)
      entry.engine.load(region, house, character, entry.engine.state.beds).then(() => {
        if (active !== entry) return
        // A newer block may have arrived while the images were being decoded.
        sync(entry)
        entry.ready = true
      }).catch(fallback)
    } catch (error) { fallback(error) }
  }
  function door(method) {
    if (!active || (!active.legacy && !active.ready)) return false
    return active.engine[method]()
  }
  return {
    update, pause,
    enterHouse: () => door('enterHouse'),
    exitHouse: () => door('exitHouse'),
    dispose() { disposed = true; pause() }
  }
}
