<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import { ORDER_STATUSES, type OrderQuery, type OrderStatus } from '../types.ts';

const props = defineProps<{
  query: OrderQuery;
  statusCounts: Record<OrderStatus, number> | null;
}>();
const emit = defineEmits<{ change: [changes: Partial<OrderQuery>] }>();

const filters = computed(() => {
  const counts = props.statusCounts;
  const all = counts && Object.values(counts).reduce((sum, count) => sum + count, 0);
  return [
    { label: 'All', status: null, count: all },
    ...ORDER_STATUSES.map((status) => ({ label: status, status, count: counts?.[status] ?? null })),
  ];
});

// Headers do the sorting on wide screens; this replaces them where the table becomes a list.
const SORT_OPTIONS = {
  'priority:desc': 'Highest priority',
  'dueDate:asc': 'Due soonest',
  'quantity:desc': 'Largest quantity',
  'productName:asc': 'Product name',
  'id:desc': 'Newest',
};

function selectSort(event: Event) {
  const [sort, direction] = (event.target as HTMLSelectElement).value.split(':');
  emit('change', { sort, direction } as Partial<OrderQuery>);
}

const search = ref(props.query.search);
let typingTimer: ReturnType<typeof setTimeout> | undefined;

function searchSoon() {
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => emit('change', { search: search.value.trim() }), 250);
}
onBeforeUnmount(() => clearTimeout(typingTimer));
</script>

<template>
  <div class="toolbar">
    <div class="filters" role="group" aria-label="Filter by status">
      <button
        v-for="filter in filters"
        :key="filter.label"
        class="filter"
        :aria-pressed="query.status === filter.status"
        @click="emit('change', { status: filter.status })"
      >
        {{ filter.label }} <span class="filter__count">{{ filter.count ?? '' }}</span>
      </button>
    </div>

    <label class="sort-select">
      <span class="visually-hidden">Sort orders by</span>
      <select :value="`${query.sort}:${query.direction}`" @change="selectSort">
        <option v-for="(label, value) in SORT_OPTIONS" :key="value" :value="value">{{ label }}</option>
      </select>
    </label>

    <label class="search">
      <span class="visually-hidden">Search by product or order ID</span>
      <input v-model="search" type="search" placeholder="Search product or order ID" @input="searchSoon" />
    </label>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}
.filter {
  min-height: 2.5rem;
  padding: 0 0.875rem;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--ink);
  font-weight: 500;
}
.filter:hover {
  background: var(--line);
}
.filter[aria-pressed='true'] {
  background: var(--enamel);
  color: #fff;
}
.filter__count {
  margin-left: 0.25rem;
  font-variant-numeric: tabular-nums;
  opacity: 0.8;
}
.search {
  flex: 0 1 17rem;
}
.sort-select {
  display: none;
}

@media (max-width: 64rem) {
  .search {
    flex: 1 1 11rem;
  }
  .sort-select {
    display: block;
    flex: 1 1 9rem;
  }
}
</style>
