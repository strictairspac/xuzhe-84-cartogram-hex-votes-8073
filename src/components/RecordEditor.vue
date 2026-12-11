<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { fields } from '../domain/records'
import type { Item } from '../core/types'
import FieldInput from './FieldInput.vue'

const props = defineProps<{
  source: Item
  onSave: (item: Item) => string | Promise<string>
  onRemove: (id: string) => string | Promise<string>
}>()
const emit = defineEmits<{ close: []; saved: [item: Item] }>()
const item = ref({ ...props.source, values: { ...props.source.values } })
const confirm = ref(false)
const error = ref('')
const busy = ref(false)
const dialog = ref<HTMLElement>()
let previous: HTMLElement | null
onMounted(() => {
  previous = document.activeElement as HTMLElement | null
  dialog.value?.querySelector('input')?.focus()
})
onBeforeUnmount(() => { previous?.focus() })
function finish(message: string, savedItem?: Item) {
  if (message) {
    error.value = message
    return
  }
  if (savedItem) emit('saved', savedItem)
  emit('close')
}
async function submitSave() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const message = await props.onSave(item.value)
    finish(message, item.value)
  } finally {
    busy.value = false
  }
}
async function removeRecord() {
  if (busy.value) return
  busy.value = true
  try {
    const message = await props.onRemove(item.value.id)
    finish(message)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="edit-layer" @keydown.esc="$emit('close')">
    <section ref="dialog" class="edit-sheet" role="dialog" aria-modal="true" aria-labelledby="editor-heading" data-testid="record-editor">
      <div class="editor-title"><h2 id="editor-heading">{{ source.id ? '编辑记录' : '新增记录' }}</h2><AppButton :disabled="busy" @click="$emit('close')">关闭</AppButton></div>
      <form class="form-grid" novalidate @submit.prevent="submitSave">
        <label class="field"><span>记录名称</span><input v-model="item.name" name="name" /></label>
        <label class="field"><span>记录分组</span><input v-model="item.group" name="group" /></label>
        <div class="form-grid compact"><FieldInput v-for="field in fields" :key="field.key" :field="field"
          :value="item.values[field.key] ?? ''" @change="item.values[field.key] = $event" /></div>
        <label class="field"><span>备注</span><textarea v-model="item.note" name="note" rows="3" placeholder="可写单号与读数，例如：单号 窗1-01，读数 48" /></label>
        <p v-if="error" class="feedback" role="alert">{{ error }}</p>
        <div class="actions action-row">
          <AppButton primary type="submit" :disabled="busy">{{ busy ? '保存中…' : '保存记录' }}</AppButton>
          <AppButton v-if="source.id" :disabled="busy" @click="confirm ? removeRecord() : (confirm = true)">{{ confirm ? '确认删除' : '删除记录' }}</AppButton>
        </div>
        <p class="editor-hint">保存后会在「交单与单号」中留下一张本类目快照单，与其他窗口的交单分别保留、互不覆盖。</p>
      </form>
    </section>
  </div>
</template>
