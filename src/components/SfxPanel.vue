<script setup lang="ts">
import { L } from '../catalog'
import { mode, vol, sfxOffset, bumpLead, testSfx } from '../useCueSfx'
</script>
<template>
  <div class="sfxPanel">
    <div class="sfxRow">
      <span>{{ L.sfx }}</span>
      <div class="sfxCtrl">
        <select id="sfxMode" v-model="mode" :aria-label="L.sfx">
          <option value="off">{{ L.sfxOff }}</option>
          <option value="hands">{{ L.sfxHands }}</option>
          <option value="all">{{ L.sfxAll }}</option>
        </select>
        <button type="button" class="sfxTest" data-do="testSfx" @click="testSfx">{{ L.sfxTest }}</button>
      </div>
    </div>
    <div class="sfxRow">
      <span>{{ L.sfxVol }}</span>
      <div class="sfxCtrl">
        <input
          type="range"
          id="sfxVolume"
          min="0"
          max="100"
          step="1"
          :value="Math.round(vol * 100)"
          :aria-label="L.sfxVol"
          @input="vol = ($event.target as HTMLInputElement).valueAsNumber / 100"
        />
        <output class="sfxOut" id="sfxLevel">{{ Math.round(vol * 100) }}%</output>
      </div>
    </div>
    <div class="sfxRow">
      <span>{{ L.sfxLead }}</span>
      <div class="sfxCtrl">
        <button type="button" class="sfxStep" data-do="sfxLess" :aria-label="L.sfxLess" @click="bumpLead(-1)">
          −
        </button>
        <output class="sfxOut" id="sfxLeadVal">{{ sfxOffset > 0 ? '+' : '' }}{{ sfxOffset }} ms</output>
        <button type="button" class="sfxStep" data-do="sfxMore" :aria-label="L.sfxMore" @click="bumpLead(1)">
          +
        </button>
      </div>
    </div>
  </div>
</template>
