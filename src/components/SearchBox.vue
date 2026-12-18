<script setup lang="ts">
import Icon from './Icon.vue'
defineProps<{ id: string; label: string }>()
const model = defineModel<string>({ required: true })
</script>
<template>
  <label class="query"
    ><Icon name="search" :size="18" /><input
      type="search"
      :id="id"
      v-model="model"
      :placeholder="label"
      :aria-label="label"
      autocomplete="off"
  /></label>
</template>
