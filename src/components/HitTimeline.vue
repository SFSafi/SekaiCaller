<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { time, hitTimeline as cfg } from '../catalog'
import { cueSettings, replyRomaji } from '../cueSettings'
import { compiledTiming, hits, position, seek, sheet} from '../player'
import { posToSec, secToBarFloat } from '../timing.mjs'

const bar = ref<HTMLElement>()
const mobile = ref(false),
  width = ref(1)
const win = computed(() => (mobile.value ? cfg.windowSec.mobile : cfg.windowSec.desktop))
const start = computed(() => position.value - win.value * cfg.pastRatio)
const translate = (t: number) =>
  'translate3d(' + (((t - start.value) * width.value) / win.value).toFixed(1) + 'px,0,0)'

const replyCues = computed(() =>
!cueSettings.reply.visible ? [] :   (sheet.value?.cues ?? []).filter((c) => c.kind === 'reply').sort((a, b) => a.at - b.at),
)
const hasReplies = computed(() => replyCues.value.length > 0)
const activeReply = computed(() => {
const t = position.value
const c = replyCues.value.find((r) => t >= r.at - 0.6 && t <= r.end + 0.15)
if (!c) return null
  const text = replyRomaji.value && c.romaji ? c.romaji : c.label
const words = text.split(' ').filter(Boolean)
if (c.hits && c.hits.length === words.length) {
let activeIdx = -1
for (let i = 0; i < c.hits.length; i++) {
const next = c.hits[i + 1] ?? c.end + 0.15
if (t >= c.hits[i] - 0.05 && t < next) {
activeIdx = i
break
}
}
return words.map((text, i) => ({ text, on: i === activeIdx }))
}
return [{ text: c.label, on: t >= c.at - 0.05 && t <= c.end }]
})
  
interface TimelineTick {
  key: string
  t: number
  label: string
  major: boolean
}

const ticks = computed<TimelineTick[]>(() => {
  const timing = compiledTiming.value
  const from = start.value
  const to = from + win.value
  if (timing) {
    const firstBar = Math.max(1, Math.floor(secToBarFloat(Math.max(timing.offsetSec, from), timing).barFloat))
    const lastBar = Math.max(firstBar, Math.ceil(secToBarFloat(to, timing).barFloat))
    const changeByBar = new Map<number, { bpm?: number; meter?: [number, number] }>()
    for (const seg of timing.segments) {
      if (seg.index === 0) continue
      if (seg.startPos[1] === 0) {
        const prev = timing.segments[seg.index - 1]
        const info: { bpm?: number; meter?: [number, number] } = {}
        if (seg.bpm !== prev.bpm) info.bpm = seg.bpm
        if (seg.meter[0] !== prev.meter[0] || seg.meter[1] !== prev.meter[1]) info.meter = seg.meter
        changeByBar.set(seg.startPos[0], info)
      }
    }
    const items: TimelineTick[] = []
    for (let b = firstBar; b <= lastBar; b++) {
      const t = posToSec([b, 0, 1], timing)
      if (t >= from - 0.05 && t <= to + 0.05) {
        const ch = changeByBar.get(b)
        const tag = ch?.meter
          ? `M${b} ${ch.meter[0]}/${ch.meter[1]}`
          : ch?.bpm
            ? `M${b} ♩${Math.round(ch.bpm)}`
            : `M${b}`
        items.push({ key: 'm:' + b, t, label: tag, major: true })
      }
    }
    return items
  }
  const step = win.value <= 5 ? 1 : 2
  const items: TimelineTick[] = []
  for (let s = Math.max(0, Math.ceil(from / step) * step); s <= to; s += step) {
    items.push({ key: 's:' + s, t: s, label: time(s), major: true })
  }
  return items
})

const points = computed(() =>
  hits.value.map(({ t, kind, index, spacing }, id) => {
    const shape = kind === 'ppph' && index % 4 !== 3 ? 'clap' : kind
    const spec = { ...cfg.defaultHit, ...cfg.kinds[shape] }
    const scale = mobile.value ? (spec.mobileScale ?? 1.1) : 1
    // Leave daylight between the two strikes of a quick double clap.
    const maxWidth = Math.max(5, Math.floor(spacing * width.value / win.value) - 2)
    const w = Math.min(Math.round(spec.width * scale), maxWidth),
      h = Math.round(spec.height * scale)
    return {
      id,
      t,
      tolerance: Math.min(cfg.hitToleranceSec, spacing / 2),
      rotation: spec.rotate ? ' rotate(' + spec.rotate + 'deg)' : '',
      style: {
        width: w + 'px',
        height: h + 'px',
        margin: -h / 2 + 'px 0 0 ' + -w / 2 + 'px',
        top: (cfg.lanes[spec.lane] ?? cfg.lanes.hand).top,
        background: spec.color,
        borderRadius: spec.radius,
      },
    }
  }),
)
const visible = computed(() => {
  const t = position.value,
    from = start.value - 0.15,
    to = start.value + win.value + 0.15
  return points.value
    .filter((p) => p.t >= from && p.t <= to)
    .map((p) => {
      const on = Math.abs(p.t - t) < p.tolerance
      return {
        ...p,
        on,
        past: p.t < t - cfg.pastFadeSec,
        transform: translate(p.t) + p.rotation + (on ? ' scale(1.42)' : ''),
      }
    })
})
function resize() {
  width.value = bar.value?.clientWidth || 1
  mobile.value = innerWidth <= cfg.windowSec.mobileBreakpoint
}
onMounted(() => {
  resize()
  window.addEventListener('resize', resize)
})
onBeforeUnmount(() => window.removeEventListener('resize', resize))
let drag: { x: number; t: number; moved: boolean } | undefined
function begin(e: PointerEvent) {
  drag = { x: e.clientX, t: position.value, moved: false }
  bar.value!.setPointerCapture(e.pointerId)
}
function move(e: PointerEvent) {
  if (!drag) return
  const dx = e.clientX - drag.x
  if (Math.abs(dx) > 4) drag.moved = true
  if (drag.moved) seek(drag.t - (dx / width.value) * win.value)
}
function end(e: PointerEvent) {
  if (drag && !drag.moved && e.type === 'pointerup') {
    const rect = bar.value!.getBoundingClientRect()
    seek(start.value + ((e.clientX - rect.left) / rect.width) * win.value)
  }
  drag = undefined
}
</script>
<template>
  <div class="miniDock" :class="{ compact: mobile , hasReplies}">
<div v-if="hasReplies" class="miniReplies" aria-live="polite">
<template v-if="activeReply">
<span
v-for="(w, i) in activeReply"
:key="i"
class="replyWord"
:class="{ on: w.on }"
>{{ w.text }}</span
>
</template>
<span v-else class="replyIdle">…</span>
</div>
    <div
      ref="bar"
      class="miniTrack"
      id="miniTrack"
      @pointerdown="begin"
      @pointermove="move"
      @pointerup="end"
      @pointercancel="end"
    >
      <div class="miniTicks" id="miniTicks">
        <i
          v-for="tick in ticks"
          :key="tick.key"
          class="miniTick sec"
          :data-s="tick.label"
          :style="{ transform: translate(tick.t) }"
        ></i>
      </div>
      <div class="miniHits" id="miniHits">
        <i
          v-for="p in visible"
          :key="p.id"
          class="miniHit"
          :class="{ on: p.on, past: p.past }"
          :style="[p.style, { transform: p.transform }]"
        ></i>
      </div>
      <div class="miniPast" :style="{ '--past': cfg.pastRatio * 100 + '%' }"></div>
    </div>
  </div>
</template>
