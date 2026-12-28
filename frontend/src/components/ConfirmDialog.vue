<script setup lang="ts">
import { useTemplateRef, watch } from 'vue';

const props = defineProps<{ open: boolean; title: string; confirmLabel: string }>();
defineEmits<{ confirm: []; cancel: [] }>();

const dialog = useTemplateRef('dialog');

// The native dialog traps focus, closes on Escape and returns focus to the button that opened it.
watch(
  () => props.open,
  (open) => (open ? dialog.value?.showModal() : dialog.value?.close()),
  { flush: 'post' },
);
</script>

<template>
  <dialog ref="dialog" class="dialog" aria-labelledby="dialog-title" @cancel.prevent="$emit('cancel')">
    <h2 id="dialog-title">{{ title }}</h2>
    <p><slot /></p>
    <div class="dialog__actions">
      <button class="button" @click="$emit('cancel')">Keep open</button>
      <button class="button button--primary" @click="$emit('confirm')">{{ confirmLabel }}</button>
    </div>
  </dialog>
</template>

<style scoped>
.dialog {
  width: min(100% - 2rem, 25rem);
  margin: auto;
  padding: 1.5rem;
  border: 0;
  border-top: 8px solid var(--amber);
  border-radius: 4px;
  color: var(--ink);
}
.dialog::backdrop {
  background: rgb(18 51 43 / 0.6);
}
.dialog p {
  margin: 0.5rem 0 1.5rem;
}
.dialog__actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
}
</style>
