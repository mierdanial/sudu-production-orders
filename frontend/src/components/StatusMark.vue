<script setup lang="ts">
import type { OrderStatus } from '../types.ts';

defineProps<{ status: OrderStatus }>();
</script>

<template>
  <!-- Shape as well as colour distinguishes each status. -->
  <span class="status">
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <circle v-if="status === 'Pending'" cx="8" cy="8" r="6" fill="none" stroke="var(--muted)" stroke-width="2" />
      <template v-else-if="status === 'In Progress'">
        <circle cx="8" cy="8" r="6" fill="none" stroke="var(--ink)" stroke-width="2" />
        <path d="M8 2a6 6 0 0 1 0 12z" fill="var(--amber)" stroke="var(--ink)" stroke-width="2" />
      </template>
      <template v-else>
        <circle cx="8" cy="8" r="7" fill="var(--green)" />
        <path d="m4.8 8.2 2.2 2.2 4.2-4.6" fill="none" stroke="#fff" stroke-width="2" />
      </template>
    </svg>
    {{ status }}
  </span>
</template>

<style scoped>
.status {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  white-space: nowrap;
}
</style>
