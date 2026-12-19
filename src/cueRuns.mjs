import { vocalKinds } from './editor/sheet-rules.mjs'
import { qBeatSpan } from './timing.mjs'

// Join adjacent movements for the lyric display only. A short release between
// strokes is common, so also check whether the next stroke is on cadence.
function continues(previous, cue, compiledTiming) {
  if (!previous || previous.kind !== cue.kind) return false
  if (['choreo', 'special'].includes(cue.kind) && previous.label !== cue.label) return false

  if (compiledTiming && previous.endPos && cue.pos && previous.hitPos && cue.hitPos) {
    const gapQ = qBeatSpan(previous.endPos, cue.pos, compiledTiming)
    if (gapQ <= 0.25 + 1e-6) return true
    const pHits = previous.hitPos
    const cHits = cue.hitPos
    if (pHits.length < 2 || cHits.length < 2) return false
    const stepQ = qBeatSpan(pHits.at(-1), cue.pos, compiledTiming)
    const prevStepQ = qBeatSpan(pHits.at(-2), pHits.at(-1), compiledTiming)
    const nextStepQ = qBeatSpan(cue.pos, cHits[1], compiledTiming)
    return Math.abs(stepQ - prevStepQ) <= 0.125 + 1e-6 && Math.abs(stepQ - nextStepQ) <= 0.125 + 1e-6
  }

  if (cue.at - previous.end <= 0.12) return true
  const hits = previous.hits
  if (hits.length < 2 || cue.hits.length < 2) return false
  const step = cue.at - hits.at(-1)
  return Math.abs(step - (hits.at(-1) - hits.at(-2))) <= 0.08 &&
    Math.abs(step - (cue.hits[1] - cue.at)) <= 0.08
}

export function cueRuns(cues, compiledTiming) {
  const runs = []
  let hand
  for (const cue of cues) {
    if (vocalKinds.includes(cue.kind)) {
      runs.push(cue)
    } else if (continues(hand, cue, compiledTiming)) {
      hand.end = cue.end
      if (cue.endPos) hand.endPos = cue.endPos
      hand.hits.push(...cue.hits)
      if (hand.hitPos && cue.hitPos) hand.hitPos.push(...cue.hitPos)
      hand.label = hand.label.replace(/ ×\d+$/, '')
    } else {
      hand = {
        ...cue,
        hits: [...(cue.hits ?? [])],
        ...(cue.hitPos ? { hitPos: [...cue.hitPos] } : {}),
      }
      runs.push(hand)
    }
  }
  return runs
}
