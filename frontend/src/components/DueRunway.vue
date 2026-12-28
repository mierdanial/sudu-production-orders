<script setup lang="ts">
import { computed } from 'vue';
import { daysUntil, describeDaysLeft, formatDate } from '../format.ts';

const RUNWAY_DAYS = 30;

const props = defineProps<{ dueDate: string; today: string }>();

const daysLeft = computed(() => daysUntil(props.dueDate, props.today));
const remaining = computed(() => `${Math.min(100, Math.max(0, (daysLeft.value / RUNWAY_DAYS) * 100))}%`);
const tone = computed(() => {
  if (daysLeft.value < 0) return 'overdue';
  if (daysLeft.value <= 3) return 'urgent';
  if (daysLeft.value <= 10) return 'soon';
  return 'clear';
});
</script>

<template>
  <div class="runway" :class="`runway--${tone}`">
    <div class="runway__text">
      <span>{{ formatDate(dueDate) }}</span>
      <span class="runway__left">{{ describeDaysLeft(daysLeft) }}</span>
    </div>
    <!-- Time left before the due date, on a 30-day scale. The text above says the same thing. -->
    <div class="runway__track" aria-hidden="true">
      <div class="runway__bar" :style="{ width: tone === 'overdue' ? '100%' : remaining }" />
    </div>
  </div>
</template>

<style scoped>
.runway {
  --tone: var(--green);
  min-width: 11.5rem;
}
.runway--soon {
  --tone: var(--amber);
}
.runway--urgent,
.runway--overdue {
  --tone: var(--red);
}
.runway__text {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.runway__left {
  color: var(--muted);
}
.runway--urgent .runway__left,
.runway--overdue .runway__left {
  color: var(--red);
  font-weight: 600;
}
.runway__track {
  height: 6px;
  margin-top: 0.375rem;
  background: var(--floor);
}
.runway__bar {
  height: 100%;
  min-width: 3px;
  background: var(--tone);
}
.runway--overdue .runway__bar {
  background: repeating-linear-gradient(-45deg, var(--red) 0 5px, #f3d5cf 5px 10px);
}
</style>
