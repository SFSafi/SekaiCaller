import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { clamp, cueSfx as cfg, loadPref, pref } from './catalog'
import { audio, dragging, fullPlayer, hits, playing, rate, seekRevision } from './player'

const def = cfg.defaults
const vocalSet = new Set(cfg.vocalKinds)
const stored = loadPref('sfxMode', def.mode)
export const mode = ref(['off', 'hands', 'all'].includes(stored) ? stored : def.mode)
function setting(key: string, fallback: number, min: number, max: number) {
  const n = Number(loadPref(key, String(fallback)))
  return ref(clamp(Number.isFinite(n) ? n : fallback, min, max))
}
export const vol = setting('sfxVolume', def.volume, 0, 1)
export const sfxOffset = setting('sfxOffset', def.offsetMs, ...cfg.offsetRangeMs)
export function bumpLead(direction: number) {
  sfxOffset.value = clamp(sfxOffset.value + direction * cfg.offsetStepMs, ...cfg.offsetRangeMs)
}
let ctx: AudioContext | null = null,
  out: DynamicsCompressorNode,
  noise: AudioBuffer
const active = new Set<AudioScheduledSourceNode>()
const ensure = () => {
  const AC =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  if (!ctx) {
    try {
      ctx = new AC({ latencyHint: 'interactive' })
    } catch {
      ctx = new AC()
    }
    const comp = ctx.createDynamicsCompressor(),
      cc = cfg.compressor
    comp.threshold.value = cc.threshold ?? -10
    comp.knee.value = cc.knee ?? 12
    comp.ratio.value = cc.ratio ?? 6
    comp.attack.value = cc.attack ?? 0.002
    comp.release.value = cc.release ?? 0.08
    comp.connect(ctx.destination)
    out = comp
    const len = Math.floor(ctx.sampleRate * 0.14)
    noise = ctx.createBuffer(1, len, ctx.sampleRate)
    const ch = noise.getChannelData(0)
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.6)
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}
const getLead = (c: AudioContext | null) => {
  const autoLat =
    (c && Number.isFinite(c.outputLatency) ? c.outputLatency : 0) +
    (c && Number.isFinite(c.baseLatency) ? c.baseLatency : 0)
  return autoLat + sfxOffset.value / 1000
}
const unlock = () => {
  if (!fullPlayer.value || ctx?.state === 'running') return
  const c = ensure()
  if (!c) return
  try {
    const b = c.createBuffer(1, 1, c.sampleRate),
      s = c.createBufferSource()
    s.buffer = b
    s.connect(c.destination)
    s.start(0)
  } catch {}
  if (c.state === 'suspended') c.resume().catch(() => {})
}
const trackNode = (n: AudioScheduledSourceNode) => {
  active.add(n)
  n.onended = () => active.delete(n)
}
const stop = () => {
  for (const n of active) {
    try {
      n.stop()
    } catch {}
  }
  active.clear()
}
const tone = (
  c: AudioContext,
  t: number,
  f1: number,
  f2: number,
  d: number,
  g: number,
  tp: OscillatorType = 'triangle',
) => {
  const o = c.createOscillator(),
    gn = c.createGain()
  o.type = tp
  o.frequency.setValueAtTime(f1, t)
  if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(f2, t + d)
  gn.gain.setValueAtTime(1e-4, t)
  gn.gain.linearRampToValueAtTime(g, t + 0.003)
  gn.gain.exponentialRampToValueAtTime(1e-4, t + d)
  o.connect(gn)
  gn.connect(out)
  trackNode(o)
  o.start(t)
  o.stop(t + d + 0.015)
}
const hitNoise = (c: AudioContext, t: number, f: number, q: number, d: number, g: number) => {
  const n = c.createBufferSource(),
    flt = c.createBiquadFilter(),
    gn = c.createGain()
  n.buffer = noise
  flt.type = 'bandpass'
  flt.frequency.setValueAtTime(f, t)
  flt.Q.setValueAtTime(q, t)
  gn.gain.setValueAtTime(1e-4, t)
  gn.gain.linearRampToValueAtTime(g, t + 0.002)
  gn.gain.exponentialRampToValueAtTime(1e-4, t + d)
  n.connect(flt)
  flt.connect(gn)
  gn.connect(out)
  trackNode(n)
  n.start(t)
  n.stop(t + d + 0.015)
}
const play = (k: string, when: number) => {
  const c = ensure()
  if (!c || vol.value <= 0) return
  const baseT = Math.max(c.currentTime, when ?? c.currentTime)
  const layers = cfg.voices?.[k] || cfg.defaultVoice || []
  for (const l of layers) {
    const t = baseT + (l.delay || 0),
      g = vol.value * (l.gain ?? 0.7)
    if (l.type === 'noise') hitNoise(c, t, l.freq ?? 1600, l.q ?? 1, l.dur ?? 0.07, g)
    else tone(c, t, l.f1 ?? 988, l.f2 ?? l.f1 ?? 988, l.dur ?? 0.08, g, l.wave || 'triangle')
  }
}

export async function testSfx() {
  if (vol.value <= 0) vol.value = def.volume
  const c = ensure()
  if (!c) return
  await nextTick()
  if (c.state === 'suspended') await c.resume().catch(() => {})
  for (const item of cfg.testSequence) play(item.kind, c.currentTime + item.delay)
}

export function useCueSfx() {
  let frame = 0,
    idx = 0,
    lastT = 0
  function reset() {
    stop()
    lastT = audio.currentTime
    const target = lastT + Math.max(0, getLead(ctx)) - 0.015
    const next = hits.value.findIndex((ev) => ev.t >= target)
    idx = next < 0 ? hits.value.length : next
  }
  function loop() {
    if (audio.paused) return
    const c = ctx,
      now = audio.currentTime
    if (!audio.seeking && c?.state === 'running') {
      if (Math.abs(now - lastT) > 0.15) reset()
      lastT = now
      const eff = now + getLead(c),
        events = hits.value,
        speed = audio.playbackRate
      while (idx < events.length && events[idx].t < eff - 0.05) idx++
      while (idx < events.length && events[idx].t <= eff + cfg.lookaheadSec * speed) {
        const ev = events[idx++]
        if (mode.value === 'all' || !vocalSet.has(ev.kind))
          play(ev.kind, c.currentTime + Math.max(0, (ev.t - eff) / speed))
      }
    }
    frame = requestAnimationFrame(loop)
  }
  watch(mode, (v) => pref('sfxMode', v))
  watch(vol, (v) => pref('sfxVolume', v))
  watch(sfxOffset, (v) => pref('sfxOffset', v))
  watch([fullPlayer, playing, hits, mode, rate, dragging, sfxOffset, seekRevision, vol], () => {
    cancelAnimationFrame(frame)
    stop()
    if (!fullPlayer.value || !playing.value || dragging.value || mode.value === 'off' || !vol.value) return
    ensure()
    reset()
    loop()
  })
  const unlockEvents = ['pointerdown', 'touchstart', 'keydown']
  onMounted(() => {
    for (const event of unlockEvents)
      document.addEventListener(event, unlock, { passive: true, capture: true })
    audio.addEventListener('seeked', reset)
  })
  onBeforeUnmount(() => {
    for (const event of unlockEvents) document.removeEventListener(event, unlock, true)
    audio.removeEventListener('seeked', reset)
    cancelAnimationFrame(frame)
    stop()
    ctx?.close()
    ctx = null
  })
}
