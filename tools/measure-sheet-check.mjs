import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { compileTrack } from './sheets.mjs'
import { measureSheetIssues } from '../src/editor/sheet-rules.mjs'
import { compileTiming, posToSec } from '../src/timing.mjs'
import { cueRuns } from '../src/cueRuns.mjs'

const calls = {
  wave: ['横挥', '横挥'],
  clap: ['拍手', '拍手'],
  ppph: ['PPPH', 'PPPH'],
  jump: ['里跳', '里跳'],
  hit: ['里打', '里打'],
  sing: ['跟唱', '跟唱'],
  reply: ['回应', '回应'],
  alert: ['警报', '警报'],
}

test('小节制谱面（含首拍偏移、中途变速与变拍号）可完整编译并解析修订', t => {
  const folder = mkdtempSync(join(tmpdir(), 'sekaicaller-measure-'))
  const root = pathToFileURL(folder + '/')
  const trackDir = new URL('source/tracks/pjsk-999_MeasureFixture/', root)
  mkdirSync(trackDir, { recursive: true })
  t.after(() => rmSync(folder, { recursive: true, force: true }))

  const timing = {
    offsetSec: 0.5,
    changes: [
      { at: [1, 0, 1], bpm: 120, meter: [4, 4] },
      { at: [3, 0, 1], bpm: 180, meter: [3, 4] },
    ],
  }
  const blind = {
    timebase: 'measure',
    sections: [
      { at: [1, 0, 1], lineIndex: 0, name: '序唱' },
      { at: [3, 0, 1], lineIndex: 1, name: '副歌' },
    ],
    cues: [
      {
        lineIndex: 0,
        kind: 'hit',
        label: '里打 ×2',
        at: [1, 0, 1],
        end: [1, 1, 2],
        hits: [[1, 0, 1], [1, 1, 4]],
      },
      {
        lineIndex: 1,
        kind: 'clap',
        label: '拍手 ×3',
        at: [3, 0, 1],
        end: [4, 0, 1],
        hits: [[3, 0, 1], [3, 1, 3], [3, 2, 3]],
      },
    ],
  }
  const blindText = JSON.stringify(blind, null, 2) + '\n'
  const draftSha256 = createHash('sha256').update(blindText).digest('hex')
  const addedId = randomUUID()
  const review = {
    draftSha256,
    changes: [
      {
        at: [1, 0, 1],
        kind: 'hit',
        set: {
          label: '里打 ×4',
          end: [2, 0, 1],
          hits: [[1, 0, 1], [1, 1, 4], [1, 1, 2], [1, 3, 4]],
        },
        basis: '按完整一小节四分音补齐里打。',
        refs: ['src1'],
      },
    ],
    additions: [
      {
        id: addedId,
        cue: {
          lineIndex: 1,
          kind: 'reply',
          label: 'Hai！',
          at: [3, 2, 3],
          end: [4, 0, 1],
        },
        basis: '补齐变拍段末拍回应。',
        refs: ['src1'],
      },
    ],
  }
  const refs = {
    songId: 'pjsk-999',
    date: '2026-12-19',
    lyrics: 'https://example.com/lyrics',
    recording: 'https://example.com/audio',
    draft: [{ id: 'src1', url: 'https://example.com/ref', note: 'fixture' }],
    check: [],
  }
  const lrc = '[00:00.50] 第一句测试歌词\n[00:04.50] 第二句变拍副歌\n'

  writeFileSync(new URL('timing.json', trackDir), JSON.stringify(timing, null, 2) + '\n')
  writeFileSync(new URL('blind.json', trackDir), blindText)
  writeFileSync(new URL('review.json', trackDir), JSON.stringify(review, null, 2) + '\n')
  writeFileSync(new URL('references.json', trackDir), JSON.stringify(refs, null, 2) + '\n')
  writeFileSync(new URL('lyrics.lrc', trackDir), lrc)

  const compiled = compileTrack({ id: 'pjsk-999', duration: 10, sha256: '0'.repeat(64) }, 'pjsk-999_MeasureFixture', calls, root)
  assert.equal(compiled.timebase, 'measure')
  assert.deepEqual(compiled.timing, timing)
  assert.deepEqual(compiled.lines[0].pos, [1, 0, 1])
  assert.deepEqual(compiled.lines[1].pos, [3, 0, 1])

  assert.equal(compiled.draft.cues.length, 2)
  assert.equal(compiled.draft.cues[0].at, 0.5)
  assert.equal(compiled.draft.cues[0].end, 1.5)
  assert.deepEqual(compiled.draft.cues[1].hits, [4.5, 4.833, 5.167])
  assert.deepEqual(compiled.draft.cues[1].hitPos, [[3, 0, 1], [3, 1, 3], [3, 2, 3]])

  assert(compiled.reviewed)
  assert.equal(compiled.reviewed.cues.length, 3)
  assert.deepEqual(compiled.reviewed.cues[0].hitPos, [[1, 0, 1], [1, 1, 4], [1, 1, 2], [1, 3, 4]])
  assert.equal(compiled.reviewed.cues[0].end, 2.5)
  assert.equal(compiled.reviewed.cues[2].kind, 'reply')
  assert.deepEqual(compiled.reviewed.cues[2].pos, [3, 2, 3])
})

test('measureSheetIssues 检出未约分位置、同轨重叠与负 offsetSec 越界', () => {
  const timing = {
    offsetSec: -1.0,
    changes: [{ at: [1, 0, 1], bpm: 120, meter: [4, 4] }],
  }
  const lines = [{ at: 0.0, text: '测试歌词' }]
  const issues1 = measureSheetIssues(
    {
      sections: [{ at: [1, 1, 2], lineIndex: 0, name: '序唱' }],
      cues: [{ lineIndex: 0, kind: 'hit', label: '里打 ×1', at: [1, 0, 1], end: [1, 1, 2], hits: [[1, 0, 1]] }],
    },
    lines,
    10,
    calls,
    timing,
  )
  assert(issues1.some(i => i.message.includes('超出歌曲范围')))

  const issues2 = measureSheetIssues(
    {
      sections: [{ at: [1, 1, 2], lineIndex: 0, name: '序唱' }],
      cues: [{ lineIndex: 0, kind: 'hit', label: '里打 ×1', at: [1, 2, 4], end: [2, 0, 1], hits: [[1, 2, 4]] }],
    },
    lines,
    10,
    calls,
    timing,
  )
  assert(issues2.some(i => i.message.includes('起止小节位置无效')))
})

test('cueRuns 在小节制下按四分拍距合并连续动作（即使跨慢速/快速 BPM 变化）', () => {
  const compiled = compileTiming({
    offsetSec: 0,
    changes: [{ at: [1, 0, 1], bpm: 60, meter: [4, 4] }],
  })
  const c1 = {
    kind: 'hit',
    label: '里打 ×2',
    at: posToSec([1, 0, 1], compiled),
    end: posToSec([1, 7, 16], compiled),
    pos: [1, 0, 1],
    endPos: [1, 7, 16],
    hits: [0, 1],
    hitPos: [[1, 0, 1], [1, 1, 4]],
  }
  const c2 = {
    kind: 'hit',
    label: '里打 ×2',
    at: posToSec([1, 1, 2], compiled),
    end: posToSec([2, 0, 1], compiled),
    pos: [1, 1, 2],
    endPos: [2, 0, 1],
    hits: [2, 3],
    hitPos: [[1, 1, 2], [1, 3, 4]],
  }
  const merged = cueRuns([c1, c2], compiled)
  assert.equal(merged.length, 1)
  assert.deepEqual(merged[0].endPos, [2, 0, 1])
  assert.equal(merged[0].hitPos.length, 4)
  assert.equal(merged[0].label, '里打')
})
