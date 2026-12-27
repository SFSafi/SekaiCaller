<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { L, format, readyFor, searchSongs, short } from '../catalog'
import type { Song } from '../types'
import SearchBox from './SearchBox.vue'

const emit = defineEmits<{ select: [song: Song]; close: [] }>()
const query = ref('')
const matches = computed(() => searchSongs(query.value))
const options = ref<HTMLElement>()
const active = ref(0)
watch(query, () => {
  active.value = 0
  if (options.value) options.value.scrollTop = 0
})

function navigate(event: KeyboardEvent) {
  if (event.isComposing || event.keyCode === 229) return
  const { key } = event
  if (key === 'Escape') {
    event.preventDefault()
    emit('close')
    return
  }
  const count = matches.value.length
  if (!count) return
  if (key === 'Enter') {
    event.preventDefault()
    emit('select', matches.value[active.value])
  } else if (key === 'ArrowDown' || key === 'ArrowUp') {
    event.preventDefault()
    active.value = (active.value + (key === 'ArrowDown' ? 1 : -1) + count) % count
    options.value?.children[active.value].scrollIntoView({ block: 'nearest' })
  }
}
</script>

<template>
  <div class="songSearch">
    <div class="searchLine">
      <SearchBox
        id="songSearch" v-model="query" :label="L.query" :aria-label="L.searchSongs"
        autofocus spellcheck="false" role="combobox" aria-autocomplete="list"
        aria-controls="songOptions" aria-expanded="true"
        :aria-activedescendant="matches.length ? 'songOption-' + active : undefined"
        @keydown="navigate"
      />
      <small role="status">{{ format('count', matches.length) }}</small>
    </div>
    <div id="songOptions" ref="options" role="listbox" :aria-label="L.catalog">
      <div
        v-for="(s, i) in matches" :id="'songOption-' + i" :key="s.id" :data-title="s.id"
        role="option" :aria-selected="active === i" @mousemove="active = i" @mousedown.prevent @click="emit('select', s)"
      >
        <img :src="s.cover" width="42" height="42" alt="" loading="lazy" />
        <span class="summary">
          <strong lang="ja" :title="s.title">{{ s.title }}</strong>
          <small>{{ s.artist }} · {{ s.units.map(u => short[u]).join(' / ') }}</small>
        </span>
        <span v-if="readyFor(s)" class="practice">{{ L.practice }}</span>
        <span v-else class="muted">{{ L.pending }}</span>
      </div>
    </div>
    <p v-if="!matches.length" class="empty">{{ L.empty }}</p>
  </div>
</template>

<style scoped>
.searchLine, [role=option] { display: flex; align-items: center; gap: 12px; }
.searchLine { padding: 0 10px 12px; }
.query { font-size: 16px; }
#songOptions { max-height: min(7 * 58px, 76dvh - 132px); overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; }
[role=option] { border-radius: 12px; padding: 8px 10px; cursor: pointer; line-height: 1.4; }
[aria-selected=true] { background: var(--active); }
img { border-radius: 8px; background: var(--soft); }
.summary { display: grid; gap: 2px; flex: 1; min-width: 0; }
.summary > * { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.practice, .muted { font-weight: 700; font-size: 13px; }
.practice { color: var(--teal); }
.empty { padding: 30px 0 42px; }
@media (max-width: 600px) {
  #songOptions { max-height: min(5 * 58px, 54dvh - 128px); }
  .searchLine, [role=option] { gap: 9px; padding-inline: 8px; }
  .query :deep(input)::placeholder { font-size: 13px; }
  small { font-size: 12px; }
}
</style>
