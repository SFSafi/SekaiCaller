import {
  comparePos,
  compileTiming,
  isNormalizedPos,
  posEqual,
  posToSec,
  timingIssues,
} from '../timing.mjs'

export const vocalKinds = ['sing', 'reply', 'alert']
export const alertLabel = 'Hai Se-no Hai-Hai-HaiHaiHaiHai'
const timestamp = n => Number.isFinite(n) && n === Math.round(n * 1000) / 1000
const validLineIndex = (idx, lines) => Number.isInteger(idx) && idx >= 0 && idx < lines.length

export function measureSheetIssues({ sections, cues }, lines, duration, calls, timing) {
  const issues = []
  const tIssues = timingIssues(timing)
  if (tIssues.length) {
    for (const ti of tIssues) issues.push({ message: 'timing 配置无效：' + ti.message })
    return issues
  }
  const compiled = compileTiming(timing)

  if (
    !Array.isArray(sections) ||
    !sections.length ||
    !sections.every((s, i, a) => {
      if (!s?.name?.trim() || !isNormalizedPos(s.at) || !validLineIndex(s.lineIndex, lines)) return false
      const sec = posToSec(s.at, compiled)
      if (sec < -1e-6 || sec > duration + 1e-6) return false
      return !i || (comparePos(a[i - 1].at, s.at) < 0 && a[i - 1].lineIndex < s.lineIndex)
    })
  ) {
    issues.push({ message: '段落的小节位置、歌词行锚点或顺序无效' })
  }

  if (!Array.isArray(cues) || !cues.length) {
    issues.push({ message: '至少保留一个 Call' })
    return issues
  }

  const ends = { hand: null, voice: null }
  for (const [index, c] of cues.entries()) {
    const fail = message => issues.push({ index, message })
    const label = typeof c.label === 'string' ? c.label : ''
    if (!validLineIndex(c.lineIndex, lines)) fail('没有对应的歌词行索引')
    if (!isNormalizedPos(c.at) || !isNormalizedPos(c.end) || comparePos(c.at, c.end) >= 0) {
      fail('起止小节位置无效，或结束不晚于开始')
      continue
    }
    const atSec = posToSec(c.at, compiled)
    const endSec = posToSec(c.end, compiled)
    if (atSec < -1e-6 || endSec > duration + 1e-6) {
      fail('起止小节换算后的时间超出歌曲范围')
    }
    if (!Object.hasOwn(calls, c.kind) || !label.trim()) fail('请选择动作，并填写标记或喊词')
    const voice = vocalKinds.includes(c.kind)
    const lane = voice ? 'voice' : 'hand'
    if (ends[lane] && comparePos(ends[lane], c.at) > 0) fail('和前一个同轨 Call 重叠')
    if (!ends[lane] || comparePos(c.end, ends[lane]) > 0) ends[lane] = c.end

    const hits = c.hits ?? []
    if (
      !Array.isArray(hits) ||
      !hits.every(
        (p, i) =>
          isNormalizedPos(p) &&
          comparePos(p, c.at) >= 0 &&
          comparePos(p, c.end) < 0 &&
          (!i || comparePos(hits[i - 1], p) < 0),
      )
    ) {
      fail('落点必须为已约分小节位置、按顺序排列，并且位于起点和收尾之间')
      continue
    }
    if (!voice) {
      if (!hits.length || !posEqual(hits[0], c.at)) fail('手部动作的第一个落点必须等于起点')
      const count = label.match(/ ×(\d+)$/)
      if (c.kind === 'ppph' && !(count && +count[1] * 4 === hits.length))
        fail('PPPH 每轮要有三掌和一次上击，标记末尾写「 ×轮数」')
      if (c.kind !== 'ppph' && count && +count[1] !== hits.length) fail('标记上的次数与落点数量不符')
    }
    if (c.kind === 'alert' && (label !== alertLabel || hits.length !== 8 || !posEqual(hits[0], c.at)))
      fail('警报须从起点开始标八个落点，喊词为 ' + alertLabel)
    if (c.kind === 'reply' && c.hits && label.split(' ').length !== hits.length)
      fail('回应的每组喊词对应一个落点，请用空格分开')
    if (c.kind === 'sing' && validLineIndex(c.lineIndex, lines)) {
      const part = label.replace(/[!！]$/, '').replace(/ ×\d+$/, '')
      if (!part || !lines[c.lineIndex].text.includes(part)) fail('跟唱词必须来自选中的歌词行')
    }
  }
  return issues
}

export function sheetIssues(sheet, lines, duration, calls, timing) {
  if (timing || sheet?.timebase === 'measure') {
    return measureSheetIssues(sheet, lines, duration, calls, timing)
  }
  const { sections, cues } = sheet
  const anchors = new Map(lines.map(l => [l.at, l.text]))
  const issues = []
  if (!sections.length || !sections.every((s, i, a) => s.name?.trim() && anchors.has(s.at) && (!i || a[i - 1].at < s.at))) issues.push({ message: '段落的歌词锚点或顺序无效' })
  if (!cues.length) issues.push({ message: '至少保留一个 Call' })
  const ends = { hand: 0, voice: 0 }
  for (const [index, c] of cues.entries()) {
    const fail = message => issues.push({ index, message })
    const label = typeof c.label === 'string' ? c.label : ''
    if (!anchors.has(c.line)) fail('没有对应的歌词行')
    if (!timestamp(c.at) || !timestamp(c.end) || c.at < 0 || c.at >= c.end || c.end > duration) fail('起止时间超出歌曲范围，或结束不晚于开始')
    if (!Object.hasOwn(calls, c.kind) || !label.trim()) fail('请选择动作，并填写标记或喊词')
    const voice = vocalKinds.includes(c.kind)
    const lane = voice ? 'voice' : 'hand'
    if (ends[lane] > c.at) fail('和前一个同轨 Call 重叠')
    if (Number.isFinite(c.end)) ends[lane] = Math.max(ends[lane], c.end)
    const hits = c.hits ?? []
    if (!Array.isArray(hits) || !hits.every((t, i) => timestamp(t) && t >= c.at && t < c.end && (!i || hits[i - 1] < t))) {
      fail('落点必须按顺序排列，并且位于起点和收尾之间')
      continue
    }
    if (!voice) {
      if (!hits.length || hits[0] !== c.at) fail('手部动作的第一个落点必须等于起点')
      const count = label.match(/ ×(\d+)$/)
      if (c.kind === 'ppph' && !(count && +count[1] * 4 === hits.length)) fail('PPPH 每轮要有三掌和一次上击，标记末尾写「 ×轮数」')
      if (c.kind !== 'ppph' && count && +count[1] !== hits.length) fail('标记上的次数与落点数量不符')
    }
    if (c.kind === 'alert' && (label !== alertLabel || hits.length !== 8 || hits[0] !== c.at))
      fail('警报须从起点开始标八个落点，喊词为 ' + alertLabel)
    if (c.kind === 'reply' && c.hits && label.split(' ').length !== hits.length) fail('回应的每组喊词对应一个落点，请用空格分开')
    if (c.kind === 'sing') {
      const part = label.replace(/[!！]$/, '').replace(/ ×\d+$/, '')
      if (!part || !anchors.get(c.line)?.includes(part)) fail('跟唱词必须来自选中的歌词行')
    }
  }
  return issues
}
