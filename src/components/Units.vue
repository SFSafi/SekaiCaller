<script setup lang="ts">
import { teams, short } from '../catalog'
defineProps<{ units: string[] }>()
</script>
<template>
  <span class="unit" v-for="u in units" :key="u" :class="u" :title="teams[u]"
    ><i></i><span>{{ teams[u] }}</span
    ><b>{{ short[u] }}</b></span
  >
</template>
