import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  PPQ,
  addSteps,
  barQuarterBeats,
  comparePos,
  compileTiming,
  formatBarBeat,
  formatPos,
  isNormalizedPos,
  isValidPos,
  normalizePos,
  parsePosKey,
  posEqual,
  posKey,
  posToQBeats,
  posToSec,
  qBeatSpan,
  secToBarFloat,
  secToPos,
  timingAt,
  timingAtSec,
  timingIssues,
} from '../src/timing.mjs'

const approx = (actual, expected, eps = 1e-6) => {
  assert(Math.abs(actual - expected) <= eps, `expected ${actual} ≈ ${expected} (diff=${Math.abs(actual - expected)})`)
}

test('位置规范化、约分、整数比较与键值往返', () => {
  assert.equal(PPQ, 480)
  assert.deepEqual(normalizePos([1, 0, 8]), [1, 0, 1])
  assert.deepEqual(normalizePos([12, 4, 16]), [12, 1, 4])
  assert.deepEqual(normalizePos([12, 4, 24]), [12, 1, 6])
  assert.equal(isNormalizedPos([12, 1, 6]), true)
  assert.equal(isNormalizedPos([12, 4, 24]), false)
  assert.equal(isNormalizedPos([1, 0, 4]), false)
  assert.equal(isValidPos([0, 0, 1]), false)
  assert.equal(isValidPos([1, 4, 4]), false)
  assert.equal(isValidPos([1, -1, 4]), false)

  assert(comparePos([1, 1, 6], [1, 1, 4]) < 0)
  assert(comparePos([1, 2, 4], [1, 1, 2]) === 0)
  assert(posEqual([3, 6, 24], [3, 1, 4]))
  assert.equal(posKey([12, 10, 16]), '12:5/8')
  assert.deepEqual(parsePosKey('12:5/8'), [12, 5, 8])
  assert.equal(formatPos([12, 0, 1]), 'M12')
  assert.equal(formatPos([12, 5, 8]), 'M12+5/8')
  assert.equal(formatBarBeat([12, 0, 1], [4, 4]), 'M12.1')
  assert.equal(formatBarBeat([12, 1, 2], [4, 4]), 'M12.3')
  assert.equal(formatBarBeat([12, 5, 8], [4, 4]), 'M12.3+')
})

test('常见音符与三连音步进（二分/四分/八分/十六分/八分三连音/十六分三连音）精确跨小节', () => {
  let p = [1, 0, 1]
  for (let i = 0; i < 24; i++) p = addSteps(p, 1, 24)
  assert.deepEqual(p, [2, 0, 1])

  assert.deepEqual(addSteps([1, 0, 1], 4, 12), [1, 1, 3])
  assert.deepEqual(addSteps([1, 1, 3], -4, 12), [1, 0, 1])
  assert.deepEqual(addSteps([1, 7, 8], 3, 16), [2, 1, 16])
  assert.throws(() => addSteps([1, 0, 1], -1, 4), RangeError)
})

test('恒速 4/4 拍带正/负 offsetSec 双向精确映射', () => {
  const posOffset = compileTiming({
    offsetSec: 1.25,
    changes: [{ at: [1, 0, 1], bpm: 120, meter: [4, 4] }],
  })
  approx(posToSec([1, 0, 1], posOffset), 1.25)
  approx(posToSec([1, 1, 2], posOffset), 2.25)
  approx(posToSec([1, 1, 4], posOffset), 1.75)
  approx(posToSec([1, 1, 8], posOffset), 1.5)
  approx(posToSec([1, 1, 16], posOffset), 1.375)
  approx(posToSec([1, 1, 24], posOffset), 1.25 + 2 / 24)
  approx(posToSec([5, 0, 1], posOffset), 9.25)

  assert.deepEqual(secToPos(1.25 + 2 / 24, posOffset, 24), [1, 1, 24])
  assert.deepEqual(secToPos(1.5, posOffset), [1, 1, 8])
  assert.equal(secToBarFloat(0.5, posOffset).beforeStart, true)
  assert.deepEqual(secToPos(0.5, posOffset), [1, 0, 1])

  const negOffset = compileTiming({
    offsetSec: -1.0,
    changes: [{ at: [1, 0, 1], bpm: 120, meter: [4, 4] }],
  })
  approx(posToSec([1, 1, 2], negOffset), 0.0)
  approx(posToSec([2, 0, 1], negOffset), 1.0)
  assert.deepEqual(secToPos(0.0, negOffset), [1, 1, 2])
})

test('曲中阶跃变速、小节内变速与变拍号（4/4 -> 3/4 -> 6/8）精确积分与反算', () => {
  const map = compileTiming({
    offsetSec: 0.5,
    changes: [
      { at: [1, 0, 1], bpm: 120, meter: [4, 4] },
      { at: [3, 0, 1], bpm: 240 },
      { at: [3, 1, 2], bpm: 120 },
      { at: [4, 0, 1], bpm: 180, meter: [3, 4] },
      { at: [6, 0, 1], bpm: 120, meter: [6, 8] },
    ],
  })

  assert.equal(barQuarterBeats([6, 8]), 3)
  approx(posToSec([3, 0, 1], map), 4.5)
  approx(posToSec([3, 1, 4], map), 4.75)
  approx(posToSec([3, 1, 2], map), 5.0)
  approx(posToSec([4, 0, 1], map), 6.0)
  approx(posToSec([5, 0, 1], map), 7.0)
  approx(posToSec([6, 0, 1], map), 8.0)
  approx(posToSec([7, 0, 1], map), 9.5)

  for (const pos of [[1, 0, 1], [2, 3, 8], [3, 1, 4], [3, 3, 4], [4, 1, 3], [5, 2, 3], [6, 1, 6], [7, 1, 2]]) {
    const sec = posToSec(pos, map)
    assert.deepEqual(secToPos(sec, map), pos)
  }

  approx(posToQBeats([4, 0, 1], map), 12)
  approx(qBeatSpan([4, 0, 1], [6, 0, 1], map), 6)
  assert.deepEqual(timingAt([5, 1, 3], map), { bpm: 180, meter: [3, 4], segmentIndex: 3 })
  assert.equal(timingAtSec(4.8, map).bpm, 240)
})

test('线性渐变速（linear）与自由停顿（pauseSec）正反公式精确互逆', () => {
  const map = compileTiming({
    offsetSec: 0.2,
    changes: [
      { at: [1, 0, 1], bpm: 120, meter: [4, 4], curve: 'linear' },
      { at: [2, 0, 1], bpm: 240, pauseSec: 0.75 },
    ],
  })

  const seg0Dur = 2 * Math.log(2)
  approx(posToSec([1, 0, 1], map), 0.2)
  const midSec = 0.2 + 2 * Math.log(1.5)
  approx(posToSec([1, 1, 2], map), midSec)
  approx(timingAt([1, 1, 2], map).bpm, 180)
  approx(secToBarFloat(midSec, map).barFloat, 1.5)
  approx(secToBarFloat(midSec, map).bpm, 180)

  approx(posToSec([2, 0, 1], map), 0.2 + seg0Dur + 0.75)
  const paused = secToBarFloat(0.2 + seg0Dur + 0.3, map)
  assert.equal(paused.inPause, true)
  assert.equal(paused.bar, 2)
  assert.equal(paused.frac, 0)
  approx(posToSec([2, 1, 2], map), 0.2 + seg0Dur + 0.75 + 0.5)
})

test('timingIssues 能检出各类非法配置', () => {
  assert(timingIssues({ offsetSec: NaN, changes: [{ at: [1, 0, 1], bpm: 120, meter: [4, 4] }] }).length > 0)
  assert(timingIssues({ offsetSec: 0, changes: [{ at: [2, 0, 1], bpm: 120, meter: [4, 4] }] }).length > 0)
  assert(timingIssues({ offsetSec: 0, changes: [{ at: [1, 0, 1], bpm: 0, meter: [4, 4] }] }).length > 0)
  assert(timingIssues({ offsetSec: 0, changes: [{ at: [1, 0, 1], bpm: 120, meter: [4, 3] }] }).length > 0)
  assert(
    timingIssues({
      offsetSec: 0,
      changes: [
        { at: [1, 0, 1], bpm: 120, meter: [4, 4] },
        { at: [2, 1, 2], meter: [3, 4] },
      ],
    }).length > 0,
  )
  assert(
    timingIssues({
      offsetSec: 0,
      changes: [{ at: [1, 0, 1], bpm: 120, meter: [4, 4], curve: 'linear' }],
    }).length > 0,
  )
  assert(
    timingIssues({
      offsetSec: 0,
      changes: [
        { at: [1, 0, 1], bpm: 120, meter: [4, 4] },
        { at: [5, 0, 1], bpm: 140 },
        { at: [5, 0, 1], bpm: 150 },
      ],
    }).length > 0,
  )
})
