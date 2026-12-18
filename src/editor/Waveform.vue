<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps<{ peaks?: Float32Array; duration: number; start: number; span: number; color: string }>()
const canvas = ref<HTMLCanvasElement>()
let observer: ResizeObserver
let frame = 0
function paint() {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => {
    const el = canvas.value
    const ctx = el?.getContext('2d')
    if (!el || !ctx) return
    const scale = Math.min(devicePixelRatio || 1, 2)
    const width = el.clientWidth, height = el.clientHeight
    el.width = Math.round(width * scale)
    el.height = Math.round(height * scale)
    ctx.scale(scale, scale)
    ctx.strokeStyle = props.color
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, height / 2)
    ctx.lineTo(width, height / 2)
    const peaks = props.peaks
    if (peaks && props.duration > 0) {
      const buckets = peaks.length / 2
      for (let x = 0; x < width; x += 2) {
        const t = props.start + (x / width) * props.span
        const a = Math.floor(t / props.duration * buckets)
        const b = Math.min(buckets, Math.max(a + 1, Math.ceil((t + 2 * props.span / width) / props.duration * buckets)))
        let low = 0, high = 0
        for (let i = Math.max(0, a); i < b; i++) {
          low = Math.min(low, peaks[i * 2])
          high = Math.max(high, peaks[i * 2 + 1])
        }
        ctx.moveTo(x + 0.5, height * (0.5 - high * 0.47))
        ctx.lineTo(x + 0.5, height * (0.5 - low * 0.47))
      }
    }
    ctx.stroke()
  })
}
watch(() => [props.peaks, props.duration, props.start, props.span, props.color], paint)
onMounted(() => {
  observer = new ResizeObserver(paint)
  observer.observe(canvas.value!)
  paint()
})
onBeforeUnmount(() => {
  observer.disconnect()
  cancelAnimationFrame(frame)
})
</script>

<template><canvas ref="canvas" aria-hidden="true"></canvas></template>
