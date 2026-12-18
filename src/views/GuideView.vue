<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { L, calls } from '../catalog'
import Icon from '../components/Icon.vue'
const patterns = { tap: 'x.x.x.x.', fast: 'xxxxxxxx', hit: '..x...x.', jump: '..↑...↑.', clap: 'x..xx...', ppph: 'x...xx↑.' }
const steps = ['1', '&', '2', '&', '3', '&', '4', '&']
const reading = [
  ['timesShort', 'times', 'repeat'],
  ['railShort', 'rail', 'waves'],
  ['notesShort', 'voices', 'sing'],
]
const beat = ref(-1)
let timer = 0
function toggle() {
  if (beat.value >= 0) {
    clearInterval(timer)
    beat.value = -1
    return
  }
  const began = performance.now()
  beat.value = 0
  timer = window.setInterval(
    () => (beat.value = Math.floor(((performance.now() - began) * 180) / 60000) % 8),
    32,
  )
}
onUnmounted(() => clearInterval(timer))
</script>
<template>
  <section class="listing guide">
    <div class="list-title">
      <h1>{{ L.guide }}</h1>
    </div>
    <div class="lessons">
      <div class="paper training">
        <div class="lessonTitle">
          <h2>{{ L.counting }}</h2>
          <small>{{ L.example }}</small>
          <button id="countIn" data-do="countIn" :aria-pressed="beat >= 0" @click="toggle">
            <Icon :name="beat >= 0 ? 'pause' : 'play'" :size="14" />{{ beat >= 0 ? L.stopDemo : L.startDemo }}
          </button>
        </div>
        <div class="rhythm">
          <b>90 BPM</b><b v-for="(v, i) in steps" :key="i" :class="{ now: beat === i }">{{ v }}</b>
          <template v-for="(seq, k) in patterns" :key="k">
            <span :class="['cue', k]"><Icon :name="k" :size="16" />{{ calls[k][0] }}</span>
            <i v-for="(c, i) in seq" :key="i" :class="[c === '.' ? 'rest' : k, { now: beat === i }]">{{
              c === '↑' ? c : ''
            }}</i>
          </template>
        </div>
        <p class="muted">{{ L.guideNote }}</p>
      </div>
      <div class="paper reading">
        <h2>{{ L.reading }}</h2>
        <div v-for="[a, b, i] in reading" :key="a">
          <Icon :name="i" />
          <div>
            <b>{{ L[a] }}</b>
            <p>{{ L[b] }}</p>
          </div>
        </div>
      </div>
    </div>
    <h2 class="subTitle">{{ L.actions }}</h2>
    <div class="paper glossary">
      <article v-for="([title, desc], kind) in calls" :key="kind">
        <div class="cue" :class="kind"><Icon :name="kind" :size="17" />{{ title }}</div>
        <p>{{ desc }}</p>
      </article>
    </div>
    <h2 class="subTitle">{{ L.rules }}</h2>
    <ul class="rules">
      <li v-for="n in 3" :key="n">{{ L['etiquette' + n] }}</li>
    </ul>
  </section>
</template>
