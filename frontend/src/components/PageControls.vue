<script setup lang="ts">
import { computed } from 'vue';
import { formatQuantity } from '../format.ts';

const props = defineProps<{ page: number; pageSize: number; total: number; totalPages: number }>();
defineEmits<{ go: [page: number] }>();

const first = computed(() => (props.page - 1) * props.pageSize + 1);
const last = computed(() => Math.min(props.page * props.pageSize, props.total));
</script>

<template>
  <nav class="pages" aria-label="Order pages">
    <p>{{ formatQuantity(first) }} to {{ formatQuantity(last) }} of {{ formatQuantity(total) }} orders</p>
    <div v-if="totalPages > 1" class="pages__buttons">
      <button class="button" :disabled="page <= 1" @click="$emit('go', page - 1)">Previous</button>
      <button class="button" :disabled="page >= totalPages" @click="$emit('go', page + 1)">Next</button>
    </div>
  </nav>
</template>

<style scoped>
.pages {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  min-height: 2.5rem;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.pages__buttons {
  display: flex;
  gap: 0.5rem;
}
</style>
