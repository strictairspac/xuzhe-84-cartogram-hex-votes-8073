<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import type { Item, SheetInput } from '../core/types'

const props = defineProps<{
  category: Item
  onSubmit: (input: SheetInput) => string | Promise<string>
}>()
const emit = defineEmits<{ close: []; saved: [sheetNo: string, reads: number] }>()

const sheetNo = ref('')
const reads = ref<number | ''>(Number(props.category.values.visits) || '')
const channel = ref('')
const note = ref('')
const error = ref('')
const busy = ref(false)
const dialog = ref<HTMLElement>()
let previous: HTMLElement | null

onMounted(() => {
  previous = document.activeElement as HTMLElement | null
  dialog.value?.querySelector<HTMLInputElement>('input[name="sheetNo"]')?.focus()
})
onBeforeUnmount(() => { previous?.focus() })

async function submit() {
  if (busy.value) return
  const value = Number(reads.value)
  if (reads.value === '' || !Number.isFinite(value) || value < 0) {
    error.value = '请填写有效的读数（人次）。'
    return
  }
  busy.value = true
  error.value = ''
  try {
    const payload: SheetInput = {
      categoryId: props.category.id,
      sheetNo: sheetNo.value.trim(),
      reads: Math.trunc(value),
      channel: channel.value.trim(),
      note: note.value.trim(),
    }
    const message = await props.onSubmit(payload)
    if (message) {
      error.value = message
      return
    }
    emit('saved', sheetNo.value.trim(), Math.trunc(value))
    emit('close')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="edit-layer" @keydown.esc="$emit('close')">
    <section ref="dialog" class="edit-sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-dialog-heading" data-testid="sheet-dialog">
      <div class="editor-title">
        <h2 id="sheet-dialog-heading">交单登记 · {{ category.name }}</h2>
        <AppButton :disabled="busy" @click="$emit('close')">关闭</AppButton>
      </div>
      <p class="dialog-hint">每个录入窗口各填本窗这张单。提交后单独留存为一张交单，另一窗口的单不会被覆盖；单号和读数也可以写在备注里。</p>
      <form class="form-grid" novalidate @submit.prevent="submit">
        <label class="field">
          <span>单号</span>
          <input v-model="sheetNo" name="sheetNo" maxlength="40" placeholder="例如：窗1-01、名册17号" autocomplete="off" />
        </label>
        <div class="form-grid compact">
          <label class="field">
            <span>读数（人次）</span>
            <input v-model="reads" name="reads" type="number" min="0" max="100000" step="1" inputmode="numeric" />
          </label>
          <label class="field">
            <span>交单窗口<small>选填</small></span>
            <input v-model="channel" name="channel" maxlength="20" placeholder="如：一号窗口" autocomplete="off" />
          </label>
        </div>
        <label class="field">
          <span>备注</span>
          <textarea v-model="note" name="note" rows="3" maxlength="500" placeholder="建议写明单号与读数，例如：单号 窗1-01，读数 48" />
        </label>
        <p v-if="error" class="feedback" role="alert">{{ error }}</p>
        <div class="actions action-row">
          <AppButton primary type="submit" data-testid="sheet-save" :disabled="busy">{{ busy ? '保存中…' : '保存交单' }}</AppButton>
          <AppButton :disabled="busy" @click="$emit('close')">取消</AppButton>
        </div>
      </form>
    </section>
  </div>
</template>
