<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  L,
  format,
  site,
  shows,
  seriesId,
  fmtShow,
  showInfo,
  editionLabel,
  seriesName,
  songsById,
  searchable,
} from '../catalog'
import type { Show, Song } from '../types'
import Icon from '../components/Icon.vue'
import Units from '../components/Units.vue'
import Readiness from '../components/Readiness.vue'
import SearchBox from '../components/SearchBox.vue'

const props = defineProps<{ show?: Show; no: number }>()
defineEmits<{ select: [song: Song, origin: string] }>()
const series = ref(''),
  query = ref('')
watch(
  () => [props.show, props.no],
  () => (query.value = ''),
)
const sorted = computed(() =>
  shows
    .filter((s) => !series.value || s.series === series.value)
    .sort((a, b) => b.date.localeCompare(a.date)),
)
const groups = computed(() => {
  const map = new Map<string, Show[]>()
  for (const s of sorted.value) {
    const id = [seriesId(s), s.city, s.date].join('/')
    const group = map.get(id) ?? []
    group.push(s)
    map.set(id, group)
  }
  const all = [...map.values()]
  return Object.keys(site.series)
    .map((k) => ({ k, groups: all.filter(([s]) => s.series === k) }))
    .filter((g) => g.groups.length)
})
const covers = (show: Show) =>
  show.entries
    .filter((e) => e.songId)
    .slice(0, 5)
    .map((e) => songsById.get(e.songId!)!.cover)
const rows = computed(
  () =>
    props.show?.entries
      .map((e) => ({ e, s: songsById.get(e.songId ?? '') }))
      .filter(({ e, s }) => searchable(s ?? e.title ?? '', query.value) !== 99) ?? [],
)
</script>
<template>
  <section v-if="!show" class="listing liveIndex">
    <div class="list-title">
      <h1>{{ L.live }}</h1>
      <span>{{ format('showCount', sorted.length) }}</span>
      <select id="liveSeries" v-model="series" :aria-label="L.allSeries">
        <option value="">{{ L.allSeries }}</option>
        <option v-for="(_, k) in site.series" :key="k" :value="k">{{ seriesName(k) }}</option>
      </select>
    </div>
    <template v-for="group in groups" :key="group.k">
      <h2 class="series"><Icon name="live" />{{ seriesName(group.k) }}</h2>
      <article
        v-for="slot in group.groups"
        :key="slot[0].id"
        class="ticket paper"
        :data-edition="slot[0].edition"
      >
        <div class="stamp">{{ editionLabel(slot[0]) }}</div>
        <div class="showTitle">
          <h2>{{ slot[0].name }}</h2>
          <small
            >{{ L[slot[0].city] || slot[0].city }}　<time>{{ slot[0].date }}</time></small
          >
        </div>
        <div class="lineup" aria-hidden="true">
          <img
            v-for="(cover, i) in covers(slot[0])"
            :key="i"
            class="cover"
            :src="cover"
            alt=""
            loading="lazy"
          />
        </div>
        <div class="slots">
          <a
            v-for="s in slot"
            :key="s.id"
            :href="'#live/' + s.id"
            :aria-label="fmtShow(s) + ' ' + showInfo(s)"
          >
            <Icon :name="s.slot === 'night' ? 'moon' : s.slot === 'day' ? 'sun' : 'live'" :size="16" /><b>{{
              L[s.slot] || s.slot
            }}</b
            ><small>{{ format('count', s.entries.length) }}</small
            ><Icon name="next" :size="16" />
          </a>
        </div>
      </article>
    </template>
  </section>
  <section v-else class="listing showPage">
    <a class="backLink" href="#live"><Icon name="back" :size="18" />{{ L.shows }}</a>
    <div class="paper">
      <div class="programHead">
        <div>
          <h1>{{ fmtShow(show) }}</h1>
          <small
            >{{ showInfo(show) }} · {{ format('count', show.entries.length) }}　<a
              class="link"
              :href="show.source"
              target="_blank"
              rel="noopener"
              >{{ L.source }} <Icon name="external" :size="13" /></a
          ></small>
        </div>
        <SearchBox id="showQ" v-model="query" :label="L.showQuery" />
      </div>
      <div id="program">
        <template v-for="({ s, e }, i) in rows" :key="e.no">
          <div v-if="e.encore && !rows[i - 1]?.e.encore" class="encore">{{ L.encore }}</div>
          <div :id="'track-' + e.no" class="programRow" :class="{ focused: no === e.no }">
            <span class="number">{{ String(e.no).padStart(2, '0') }}</span>
            <template v-if="s">
              <button
                class="track-title"
                :data-title="s.id"
                @click="$emit('select', s, '/' + show.id + '/' + e.no)"
              >
                <img class="cover" :src="s.cover" alt="" loading="lazy" /><span lang="ja">{{ s.title }}</span>
              </button>
              <div class="programTeam"><Units :units="s.units" /></div>
              <Readiness :song="s" :origin="'/' + show.id + '/' + e.no" />
            </template>
            <strong v-else class="programTitle">{{ e.title }}</strong>
          </div>
        </template>
        <div v-if="!rows.length" class="empty">{{ L.noRows }}</div>
      </div>
    </div>
  </section>
</template>
