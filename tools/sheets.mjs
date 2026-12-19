import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { measureSheetIssues, sheetIssues } from '../src/editor/sheet-rules.mjs'
import { renderSpecialNote } from '../src/editor/special-note.mjs'
import {
  comparePos,
  compileTiming,
  isValidPos,
  normalizePos,
  posEqual,
  posKey,
  posToSec,
  secToPos,
} from '../src/timing.mjs'

export const revisionOf = (...parts) => createHash('sha256').update(JSON.stringify(parts)).digest('hex')
const cueFields = ['line', 'kind', 'label', 'romaji', 'at', 'end', 'hits']
const measureCueFields = ['lineIndex', 'kind', 'label', 'romaji', 'at', 'end', 'hits']
const additionsId = /^[a-f0-9-]{36}$/
const roundMs = s => Math.round(s * 1000) / 1000

export const publicCue = ({ line, kind, label, romaji, at, end, hits }) => ({
  line, kind, label, ...(romaji ? { romaji } : {}), at, end, ...(hits == null ? {} : { hits }),
})

export const publicMeasureCue = ({ lineIndex, kind, label, romaji, at, end, hits }) => ({
  lineIndex,
  kind,
  label,
  ...(romaji ? { romaji } : {}),
  at: normalizePos(at),
  end: normalizePos(end),
  ...(hits == null ? {} : { hits: hits.map(normalizePos) }),
})

export function readTrackSheet({ id, duration, sha256 }, stem, root = new URL('../', import.meta.url)) {
  const dir = new URL('source/tracks/' + encodeURIComponent(stem) + '/', root)
  const reviewPath = new URL('review.json', dir)
  const timingPath = new URL('timing.json', dir)
  const raw = readFileSync(new URL('blind.json', dir), 'utf8')
  const reviewed = readFileSync(reviewPath, 'utf8')
  const lyrics = readFileSync(new URL('lyrics.lrc', dir), 'utf8')
  const referenceText = readFileSync(new URL('references.json', dir), 'utf8')
  const timingText = existsSync(timingPath) ? readFileSync(timingPath, 'utf8') : ''
  const timing = timingText ? JSON.parse(timingText) : undefined
  const record = JSON.parse(referenceText)
  assert.equal(record.songId, id)
  assert(record.lyrics?.trim() && record.recording?.trim() && /^\d{4}-\d{2}-\d{2}$/.test(record.date))
  const refs = new Set()
  assert(Array.isArray(record.draft) && Array.isArray(record.check), id + ' 缺少初制或复核来源列表')
  for (const item of [...record.draft, ...record.check]) {
    assert(item.id?.trim() && !refs.has(item.id) && item.url?.trim() && item.note?.trim(), id + ' 来源缺项或 ID 重复')
    refs.add(item.id)
  }
  const draft = JSON.parse(raw)
  const review = JSON.parse(reviewed)
  if (draft.timebase === 'measure') {
    assert(timing, id + ' 小节制谱面缺少 timing.json')
    compileTiming(timing)
  }
  assert(review.specialNote === undefined || typeof review.specialNote === 'string', id + ' 特别说明须为 Markdown 文本')
  assert.equal(createHash('sha256').update(raw.replace(/\r\n/g, '\n')).digest('hex'), review.draftSha256, id + ' 初稿有变更，请重新校对')
  const lines = lyrics.split(/\r?\n/).flatMap(line => {
    const m = /^\[(\d+):(\d+\.\d+)\]\s*(.*)$/.exec(line.trim())
    assert(!line.trim() || m && +m[2] < 60, id + ' 无效的歌词时间标签')
    assert(!m || !/^L\d+\s/.test(m[3]), id + ' 找句提示不能用作歌词')
    return m && m[3] ? [{ at: Math.round((+m[1] * 60 + +m[2]) * 1000) / 1000, text: m[3].trim() }] : []
  })
  assert(lines.length && lines.every((l, i) => l.at < duration && (!i || lines[i - 1].at < l.at)), id + ' 歌词时间顺序错误')
  return {
    draft,
    review,
    timing,
    timingPath,
    lines,
    refs,
    references: record,
    reviewPath,
    revision: revisionOf(raw, reviewed, lyrics, referenceText, timingText, duration, sha256),
  }
}

export function resolveReview(draft, review, refs) {
  const isMeasure = draft.timebase === 'measure'
  const allowedFields = isMeasure ? measureCueFields : cueFields
  const toPublic = isMeasure ? publicMeasureCue : publicCue
  const edits = new Map()
  const evidence = (basis, ids) => assert(typeof basis === 'string' && basis.trim() && Array.isArray(ids) && ids.every(k => refs.has(k)), '无效的修订依据')
  for (const change of review.changes) {
    const { at, kind, basis, refs: ids, remove, set, ...fields } = change
    const matches = draft.cues.flatMap((c, i) => {
      const sameAt = isMeasure ? isValidPos(at) && isValidPos(c.at) && posEqual(c.at, at) : c.at === at
      return sameAt && c.kind === kind ? [i] : []
    })
    assert.equal(matches.length, 1, '修订未匹配唯一事件')
    const index = matches[0]
    const labelAt = isMeasure ? posKey(at) : at
    assert(!edits.has(index), '重复修订 ' + labelAt)
    evidence(basis, ids)
    assert(!remove || remove === true && !set && !Object.keys(fields).length, '删除不能与改写并用 ' + labelAt)
    assert(!set || !Object.keys(fields).length, '修订字段请统一写在 set 内 ' + labelAt)
    edits.set(index, change)
  }
  const rows = draft.cues.flatMap((cue, i) => {
    const change = edits.get(i)
    if (!change) return [{ id: 'draft:' + i, cue: toPublic(cue) }]
    const { at, kind, basis, refs, remove, set, ...fields } = change
    return remove ? [] : [{ id: 'draft:' + i, cue: toPublic({ ...cue, ...(set ?? fields) }) }]
  })
  const added = new Set()
  for (const { id, cue, basis, refs: ids } of review.additions ?? []) {
    assert(typeof id === 'string' && additionsId.test(id) && !added.has(id), '新增事件 ID 无效或重复')
    assert(cue && typeof cue === 'object' && Object.keys(cue).every(k => allowedFields.includes(k)), '新增事件字段无效')
    evidence(basis, ids)
    added.add(id)
    rows.push({ id: 'added:' + id, cue: toPublic(cue) })
  }
  return {
    edits,
    rows: rows.sort((a, b) => (isMeasure ? comparePos(a.cue.at, b.cue.at) : a.cue.at - b.cue.at)),
  }
}

export function compileTrack(track, stem, calls, root) {
  const { id, duration } = track
  const { draft, review, timing, lines, refs } = readTrackSheet(track, stem, root)
  const { rows } = resolveReview(draft, review, refs)
  const hasReview = review.sections != null || review.changes.length > 0 || (review.additions?.length ?? 0) > 0
  const specialNoteHtml = renderSpecialNote(review.specialNote ?? '')

  if (draft.timebase === 'measure') {
    const compiled = compileTiming(timing)
    const compiledLines = lines.map(l => ({ ...l, pos: secToPos(l.at, compiled) }))
    const compileMeasureSheet = ({ sections, cues }) => {
      const first = measureSheetIssues({ sections, cues }, compiledLines, duration, calls, timing)[0]
      assert(!first, first && id + ' ' + (cues[first.index]?.at ? posKey(cues[first.index].at) : '') + '：' + first.message)
      return {
        sections: sections.map(({ at, lineIndex, name }) => ({
          at: compiledLines[lineIndex].at,
          pos: normalizePos(at),
          lineIndex,
          name,
        })),
        cues: cues.map(c => {
          const pos = normalizePos(c.at)
          const endPos = normalizePos(c.end)
          const hitPos = c.hits == null ? undefined : c.hits.map(normalizePos)
          return {
            line: compiledLines[c.lineIndex].at,
            lineIndex: c.lineIndex,
            kind: c.kind,
            label: c.label,
          ...(c.romaji ? { romaji: c.romaji } : {}),
            at: roundMs(posToSec(pos, compiled)),
            end: roundMs(posToSec(endPos, compiled)),
            pos,
            endPos,
            ...(hitPos == null ? {} : { hits: hitPos.map(p => roundMs(posToSec(p, compiled))), hitPos }),
          }
        }),
      }
    }
    return {
      duration,
      timebase: 'measure',
      timing,
      lines: compiledLines,
      draft: compileMeasureSheet(draft),
      reviewed: hasReview
        ? compileMeasureSheet({ sections: review.sections ?? draft.sections, cues: rows.map(r => r.cue) })
        : undefined,
      ...(specialNoteHtml ? { specialNoteHtml } : {}),
    }
  }

  const sheet = ({ sections, cues }) => {
    const first = sheetIssues({ sections, cues }, lines, duration, calls)[0]
    assert(!first, first && id + ' ' + (cues[first.index]?.at ?? '') + '：' + first.message)
    return { sections: sections.map(({ at, name }) => ({ at, name })), cues: cues.map(publicCue) }
  }
  return {
    duration, lines, draft: sheet(draft),
    reviewed: hasReview ? sheet({ sections: review.sections ?? draft.sections, cues: rows.map(r => r.cue) }) : undefined,
    ...(specialNoteHtml ? { specialNoteHtml } : {}),
  }
}
