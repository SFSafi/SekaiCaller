<script setup lang="ts">
import Icon from './Icon.vue'
defineProps<{ action: string; icon: string; label: string; size?: number }>()
</script>
<template>
  <button type="button" class="icon" :data-do="action" :title="label" :aria-label="label">
    <Icon :name="icon" :size="size" />
  </button>
</template>
