import { vocalKinds } from './editor/sheet-rules.mjs'

// Join adjacent movements for the lyric display only. A short release between
// strokes is common, so also check whether the next stroke is on cadence.
function continues(previous, cue) {
  if (!previous || previous.kind !== cue.kind) return false
  if (['choreo', 'special'].includes(cue.kind) && previous.label !== cue.label) return false
  if (cue.at - previous.end <= 0.12) return true
  const hits = previous.hits
  if (hits.length < 2 || cue.hits.length < 2) return false
  const step = cue.at - hits.at(-1)
  return Math.abs(step - (hits.at(-1) - hits.at(-2))) <= 0.08 &&
    Math.abs(step - (cue.hits[1] - cue.at)) <= 0.08
}

export function cueRuns(cues) {
  const runs = []
  let hand
  for (const cue of cues) {
    if (vocalKinds.includes(cue.kind)) {
      runs.push(cue)
    } else if (continues(hand, cue)) {
      hand.end = cue.end
      hand.hits.push(...cue.hits)
      hand.label = hand.label.replace(/ ×\d+$/, '')
    } else {
      hand = { ...cue, hits: [...cue.hits] }
      runs.push(hand)
    }
  }
  return runs
}
