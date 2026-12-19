export const PPQ = 480
export const VALID_METER_DENOMS = new Set([1, 2, 4, 8, 16, 32])
export const DEFAULT_SNAP_DENOMS = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32]

export function gcd(a, b) {
  a = Math.abs(a)
  b = Math.abs(b)
  while (b !== 0) {
    const t = a % b
    a = b
    b = t
  }
  return a || 1
}

export function lcm(a, b) {
  return Math.abs(a * b) / gcd(a, b)
}

export function isValidPos(pos) {
  return (
    Array.isArray(pos) &&
    pos.length === 3 &&
    Number.isInteger(pos[0]) &&
    pos[0] >= 1 &&
    Number.isInteger(pos[2]) &&
    pos[2] >= 1 &&
    Number.isInteger(pos[1]) &&
    pos[1] >= 0 &&
    pos[1] < pos[2]
  )
}

export function normalizePos(pos) {
  if (!isValidPos(pos)) throw new RangeError(`无效的小节位置: ${JSON.stringify(pos)}`)
  const [bar, num, den] = pos
  if (num === 0) return [bar, 0, 1]
  const g = gcd(num, den)
  return [bar, num / g, den / g]
}

export function isNormalizedPos(pos) {
  if (!isValidPos(pos)) return false
  const [, num, den] = pos
  return num === 0 ? den === 1 : gcd(num, den) === 1
}

export function comparePos(a, b) {
  if (a[0] !== b[0]) return a[0] - b[0]
  return a[1] * b[2] - b[1] * a[2]
}

export function posEqual(a, b) {
  return comparePos(a, b) === 0
}

export function posKey(pos) {
  const [bar, num, den] = normalizePos(pos)
  return `${bar}:${num}/${den}`
}

export function parsePosKey(key) {
  const m = /^([1-9]\d*):(\d+)\/([1-9]\d*)$/.exec(String(key).trim())
  if (!m) throw new RangeError(`无效的小节位置键: ${key}`)
  return normalizePos([Number(m[1]), Number(m[2]), Number(m[3])])
}

export function addSteps(pos, steps, den) {
  if (!Number.isInteger(steps) || !Number.isInteger(den) || den < 1) {
    throw new RangeError(`无效的步进参数: steps=${steps}, den=${den}`)
  }
  const [bar, n, d] = normalizePos(pos)
  const common = lcm(d, den)
  const total = (bar - 1) * common + n * (common / d) + steps * (common / den)
  if (total < 0) throw new RangeError('步进后的小节位置不能早于第 1 小节首拍')
  const nextBar = Math.floor(total / common) + 1
  const rem = total % common
  return normalizePos([nextBar, rem, common])
}

export function barQuarterBeats(meter) {
  return (meter[0] * 4) / meter[1]
}

export function formatPos(pos) {
  const [bar, num, den] = normalizePos(pos)
  return num === 0 ? `M${bar}` : `M${bar}+${num}/${den}`
}

export function formatBarBeat(pos, meter) {
  const [bar, num, den] = normalizePos(pos)
  if (num === 0) return `M${bar}.1`
  const beatsPerBar = meter[0]
  const beatFloat = (num / den) * beatsPerBar
  const whole = Math.floor(beatFloat + 1e-9)
  const rem = beatFloat - whole
  const beatNum = whole + 1
  return rem > 1e-6 ? `M${bar}.${beatNum}+` : `M${bar}.${beatNum}`
}

function isValidMeter(meter) {
  return (
    Array.isArray(meter) &&
    meter.length === 2 &&
    Number.isInteger(meter[0]) &&
    meter[0] >= 1 &&
    Number.isInteger(meter[1]) &&
    VALID_METER_DENOMS.has(meter[1])
  )
}

export function timingIssues(config) {
  const issues = []
  if (!config || typeof config !== 'object') {
    return [{ message: 'timing 配置必须为对象' }]
  }
  if (!Number.isFinite(config.offsetSec)) {
    issues.push({ message: 'offsetSec 必须为有限数字（首拍相对歌曲的绝对偏移秒数）' })
  }
  if (!Array.isArray(config.changes) || !config.changes.length) {
    issues.push({ message: 'changes 必须为非空数组' })
    return issues
  }
  let prev = null
  for (const [index, ch] of config.changes.entries()) {
    const fail = message => issues.push({ index, message })
    if (!ch || typeof ch !== 'object') {
      fail('变更节点必须为对象')
      continue
    }
    if (!isValidPos(ch.at)) {
      fail('变更节点的 at 必须为合法 [bar, num, den]')
      continue
    }
    const at = normalizePos(ch.at)
    if (index === 0) {
      if (!posEqual(at, [1, 0, 1])) fail('首个变更节点必须位于第 1 小节首拍 [1, 0, 1]')
      if (!(Number.isFinite(ch.bpm) && ch.bpm > 0)) fail('首个变更节点必须指定正数 bpm')
      if (!isValidMeter(ch.meter)) fail('首个变更节点必须指定合法拍号 meter（如 [4, 4]）')
    } else {
      if (prev && comparePos(at, prev) <= 0) fail('变更节点必须按小节位置严格递增')
      if (ch.bpm !== undefined && !(Number.isFinite(ch.bpm) && ch.bpm > 0)) fail('bpm 必须为正数')
      if (ch.meter !== undefined) {
        if (!isValidMeter(ch.meter)) fail('meter 拍号格式无效')
        else if (at[1] !== 0) fail('拍号变更必须位于小节首拍（num = 0）')
      }
      if (ch.bpm === undefined && ch.meter === undefined && !(Number.isFinite(ch.pauseSec) && ch.pauseSec > 0)) {
        fail('变更节点至少需修改 bpm、meter 或设置 pauseSec')
      }
    }
    if (ch.curve !== undefined && ch.curve !== 'step' && ch.curve !== 'linear') {
      fail('curve 仅支持 "step" 或 "linear"')
    }
    if (ch.curve === 'linear' && index === config.changes.length - 1) {
      fail('最后一个变更节点不能使用 linear 渐变速')
    }
    if (ch.pauseSec !== undefined && !(Number.isFinite(ch.pauseSec) && ch.pauseSec >= 0)) {
      fail('pauseSec 必须为非负数字')
    }
    prev = at
  }
  return issues
}

function segmentDurationSec(deltaQ, b0, b1, curve) {
  if (deltaQ <= 0) return 0
  if (curve !== 'linear' || Math.abs(b1 - b0) < 1e-12) {
    return (deltaQ * 60) / b0
  }
  return ((60 * deltaQ) / (b1 - b0)) * Math.log(b1 / b0)
}

function elapsedToDeltaQ(elapsedSec, totalQ, b0, b1, curve) {
  if (elapsedSec <= 0) return 0
  if (curve !== 'linear' || Math.abs(b1 - b0) < 1e-12) {
    return (elapsedSec * b0) / 60
  }
  const bAt = b0 * Math.exp((elapsedSec * (b1 - b0)) / (60 * totalQ))
  return (totalQ * (bAt - b0)) / (b1 - b0)
}

function posBarFloat(pos) {
  return pos[0] + pos[1] / pos[2]
}

export function compileTiming(config) {
  const issues = timingIssues(config)
  if (issues.length) {
    const first = issues[0]
    throw new RangeError(first.index === undefined ? first.message : `timing.changes[${first.index}]: ${first.message}`)
  }
  const { offsetSec, changes } = config
  const segments = []
  let curBpm = changes[0].bpm
  let curMeter = [...changes[0].meter]
  let curSec = offsetSec
  let curQBeats = 0

  for (let i = 0; i < changes.length; i++) {
    const ch = changes[i]
    const next = changes[i + 1]
    if (ch.bpm !== undefined) curBpm = ch.bpm
    if (ch.meter !== undefined) curMeter = [...ch.meter]
    const startPos = normalizePos(ch.at)
    const endPos = next ? normalizePos(next.at) : null
    const curve = ch.curve ?? 'step'
    const pauseSec = ch.pauseSec ?? 0
    const endBpm = curve === 'linear' && next ? (next.bpm ?? curBpm) : curBpm
    const qPerBar = barQuarterBeats(curMeter)
    const startBarF = posBarFloat(startPos)
    const endBarF = endPos ? posBarFloat(endPos) : Infinity
    const spanQBeats = endPos ? (endBarF - startBarF) * qPerBar : Infinity
    const activeSec = curSec + pauseSec
    const durSec = endPos ? segmentDurationSec(spanQBeats, curBpm, endBpm, curve) : Infinity
    const endSec = endPos ? activeSec + durSec : Infinity
    const endQBeats = endPos ? curQBeats + spanQBeats : Infinity

    segments.push({
      index: i,
      startPos,
      endPos,
      startBarF,
      endBarF,
      bpm: curBpm,
      endBpm,
      meter: curMeter,
      qPerBar,
      curve,
      pauseSec,
      startSec: curSec,
      activeSec,
      endSec,
      startQBeats: curQBeats,
      endQBeats,
      spanQBeats,
    })

    curSec = endSec
    curQBeats = endQBeats
  }

  return { offsetSec, segments }
}

function findSegmentByPos(pos, segments) {
  let lo = 0
  let hi = segments.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (comparePos(segments[mid].startPos, pos) <= 0) lo = mid
    else hi = mid - 1
  }
  return segments[lo]
}

function findSegmentBySec(sec, segments) {
  let lo = 0
  let hi = segments.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (segments[mid].startSec <= sec) lo = mid
    else hi = mid - 1
  }
  return segments[lo]
}

export function posToQBeats(pos, compiled) {
  const p = normalizePos(pos)
  const seg = findSegmentByPos(p, compiled.segments)
  const deltaBars = posBarFloat(p) - seg.startBarF
  return seg.startQBeats + deltaBars * seg.qPerBar
}

export function qBeatSpan(a, b, compiled) {
  return posToQBeats(b, compiled) - posToQBeats(a, compiled)
}

export function posToSec(pos, compiled) {
  const p = normalizePos(pos)
  const seg = findSegmentByPos(p, compiled.segments)
  const deltaQ = (posBarFloat(p) - seg.startBarF) * seg.qPerBar
  if (seg.curve === 'linear' && Math.abs(seg.endBpm - seg.bpm) >= 1e-12) {
    const bAt = seg.bpm + ((seg.endBpm - seg.bpm) * deltaQ) / seg.spanQBeats
    return seg.activeSec + ((60 * seg.spanQBeats) / (seg.endBpm - seg.bpm)) * Math.log(bAt / seg.bpm)
  }
  return seg.activeSec + (deltaQ * 60) / seg.bpm
}

export function timingAt(pos, compiled) {
  const p = normalizePos(pos)
  const seg = findSegmentByPos(p, compiled.segments)
  let bpm = seg.bpm
  if (seg.curve === 'linear' && Number.isFinite(seg.spanQBeats) && seg.spanQBeats > 0) {
    const deltaQ = (posBarFloat(p) - seg.startBarF) * seg.qPerBar
    bpm = seg.bpm + ((seg.endBpm - seg.bpm) * deltaQ) / seg.spanQBeats
  }
  return { bpm, meter: seg.meter, segmentIndex: seg.index }
}

export function secToBarFloat(sec, compiled) {
  const first = compiled.segments[0]
  if (sec < first.startSec) {
    const deltaQ = ((sec - first.startSec) * first.bpm) / 60
    const barFloat = 1 + deltaQ / first.qPerBar
    return {
      barFloat,
      bar: Math.floor(barFloat),
      frac: barFloat - Math.floor(barFloat),
      bpm: first.bpm,
      meter: first.meter,
      segmentIndex: 0,
      inPause: false,
      beforeStart: true,
    }
  }
  const seg = findSegmentBySec(sec, compiled.segments)
  if (sec < seg.activeSec) {
    return {
      barFloat: seg.startBarF,
      bar: seg.startPos[0],
      frac: seg.startPos[1] / seg.startPos[2],
      bpm: seg.bpm,
      meter: seg.meter,
      segmentIndex: seg.index,
      inPause: true,
      beforeStart: false,
    }
  }
  const elapsed = sec - seg.activeSec
  const deltaQ = elapsedToDeltaQ(elapsed, seg.spanQBeats, seg.bpm, seg.endBpm, seg.curve)
  const barFloat = seg.startBarF + deltaQ / seg.qPerBar
  const bar = Math.floor(barFloat + 1e-12)
  const frac = Math.max(0, barFloat - bar)
  const bpm =
    seg.curve === 'linear' && Number.isFinite(seg.spanQBeats) && seg.spanQBeats > 0
      ? seg.bpm + ((seg.endBpm - seg.bpm) * deltaQ) / seg.spanQBeats
      : seg.bpm
  return {
    barFloat,
    bar,
    frac,
    bpm,
    meter: seg.meter,
    segmentIndex: seg.index,
    inPause: false,
    beforeStart: false,
  }
}

export function timingAtSec(sec, compiled) {
  const { bpm, meter, segmentIndex, inPause } = secToBarFloat(sec, compiled)
  return { bpm, meter, segmentIndex, inPause }
}

export function quantizeBarFloat(barFloat, snapDen) {
  if (barFloat <= 1) return [1, 0, 1]
  if (snapDen !== undefined) {
    if (!Number.isInteger(snapDen) || snapDen < 1) throw new RangeError(`无效的吸附分母: ${snapDen}`)
    const total = Math.max(0, Math.round((barFloat - 1) * snapDen))
    const bar = Math.floor(total / snapDen) + 1
    const rem = total % snapDen
    return normalizePos([bar, rem, snapDen])
  }
  let bestPos = [Math.max(1, Math.round(barFloat)), 0, 1]
  let bestErr = Math.abs(barFloat - bestPos[0])
  for (const den of DEFAULT_SNAP_DENOMS) {
    const total = Math.max(0, Math.round((barFloat - 1) * den))
    const err = Math.abs(barFloat - (1 + total / den))
    if (err + 1e-9 < bestErr) {
      bestErr = err
      const bar = Math.floor(total / den) + 1
      bestPos = normalizePos([bar, total % den, den])
    }
  }
  return bestPos
}

export function secToPos(sec, compiled, snapDen) {
  const { barFloat, beforeStart } = secToBarFloat(sec, compiled)
  if (beforeStart) return [1, 0, 1]
  return quantizeBarFloat(barFloat, snapDen)
}
