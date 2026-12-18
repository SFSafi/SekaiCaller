<script setup lang="ts">
import { L, songPath, readyFor } from '../catalog'
import type { Song } from '../types'
import Icon from './Icon.vue'
defineProps<{ song: Song; origin?: string }>()
</script>
<template>
  <a v-if="readyFor(song)" class="ready" :href="songPath(song, origin)"
    ><Icon name="book" :size="16" /><span>{{ L.practice }}</span></a
  >
  <span v-else class="pending">{{ L.pending }}</span>
</template>
