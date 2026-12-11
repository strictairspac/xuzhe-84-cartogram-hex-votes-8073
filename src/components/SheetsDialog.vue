<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import 'element-plus/es/components/message/style/css'
import { rowTime } from '../core/workspace'
import { sheetsOfCategory } from '../core/sheets'
import type { Item } from '../core/types'
import { useWorkspace, workspace } from '../store'

const props = defineProps<{ category: Item }>()
const emit = defineEmits<{ close: [] }>()

const app = useWorkspace()
const dialog = ref<HTMLElement>()
const sheets = computed(() => sheetsOfCategory(app.state, props.category.id))
const adoption = computed(() => app.state.adoptions[props.category.id])
const editable = computed(() => app.state.role === 'operator')

const manualCount = ref<number>(adoption.value?.count ?? (Number(props.category.values.visits) || 0))
const sourceSheetId = ref<string>(adoption.value?.sheetId ?? sheets.value[0]?.id ?? '')
const error = ref('')
const busy = ref(false)

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close')
}
onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  dialog.value?.focus()
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))

async function adopt(sheetId: string, sheetNo: string, reads: number) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const message = await workspace.adopt(props.category.id, sheetId)
    if (message) {
      error.value = message
      return
    }
    ElMessage.success(`已标明采用数 ${reads} 人次，取自单号 ${sheetNo}`)
  } finally {
    busy.value = false
  }
}

async function markManual() {
  if (busy.value) return
  const count = Number(manualCount.value)
  if (!Number.isFinite(count) || count < 0) {
    error.value = '请填写有效的采用数。'
    return
  }
  busy.value = true
  error.value = ''
  try {
    const message = await workspace.setAdoption(props.category.id, Math.trunc(count), sourceSheetId.value || undefined)
    if (message) {
      error.value = message
      return
    }
    ElMessage.success(`排版采用数已标明为 ${Math.trunc(count)} 人次`)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="edit-layer" @keydown.esc="$emit('close')">
    <section ref="dialog" tabindex="-1" class="edit-sheet sheet-detail" role="dialog" aria-modal="true" aria-labelledby="sheets-dialog-heading" data-testid="sheets-dialog">
      <div class="editor-title">
        <h2 id="sheets-dialog-heading">交单明细 · {{ category.name }}</h2>
        <AppButton @click="$emit('close')">关闭</AppButton>
      </div>

      <section class="adoption-banner" :data-testid="`adoption-banner-${category.id}`">
        <span class="adoption-banner-label">今晚排版采用数</span>
        <strong class="adoption-banner-count">{{ adoption ? adoption.count : 0 }}<small> 人次</small></strong>
        <span class="adoption-banner-source">
          {{ adoption ? '取自单号：' + (adoption.sheetNo || '手工标明') : '尚未标明，蜂窝排版按 0 计入' }}
        </span>
      </section>

      <h3 class="detail-subhead">两张单 / 全部交单（{{ sheets.length }}）</h3>
      <ul v-if="sheets.length" class="detail-sheet-list">
        <li v-for="sheet in sheets" :key="sheet.id" class="detail-sheet" :class="{ 'is-adopted': adoption?.sheetId === sheet.id }">
          <div class="detail-sheet-top">
            <span class="sheet-no">单号 {{ sheet.sheetNo }}</span>
            <span class="sheet-reads">{{ sheet.reads }} 人次</span>
            <StatusPill v-if="adoption?.sheetId === sheet.id" tone="good">采用中</StatusPill>
          </div>
          <p v-if="sheet.note" class="sheet-note">{{ sheet.note }}</p>
          <div class="detail-sheet-meta">
            <small>{{ rowTime(sheet.createdAt) }}<template v-if="sheet.channel"> · {{ sheet.channel }}</template><template v-if="sheet.via === 'editor'"> · 编辑留单</template></small>
            <AppButton v-if="editable && adoption?.sheetId !== sheet.id" class="small-button" :disabled="busy"
              :aria-label="`采用单号 ${sheet.sheetNo} 的读数 ${sheet.reads} 人次`"
              @click="adopt(sheet.id, sheet.sheetNo, sheet.reads)">采用此单</AppButton>
          </div>
        </li>
      </ul>
      <p v-else class="empty">该类目还没有交单。</p>

      <section v-if="editable" class="manual-adoption">
        <h3 class="detail-subhead">直接标明采用数</h3>
        <div class="manual-row">
          <label class="field"><span>采用数（人次）</span>
            <input v-model.number="manualCount" name="adoption-count" type="number" min="0" max="100000" step="1" />
          </label>
          <label class="field"><span>取自单号</span>
            <select v-model="sourceSheetId" name="adoption-source">
              <option value="">手工标明（不关联单）</option>
              <option v-for="sheet in sheets" :key="sheet.id" :value="sheet.id">{{ sheet.sheetNo }} · {{ sheet.reads }} 人次</option>
            </select>
          </label>
          <AppButton primary :disabled="busy" @click="markManual">标明采用数</AppButton>
        </div>
        <p v-if="error" class="feedback" role="alert">{{ error }}</p>
        <p class="editor-hint">蜂窝排版只把这里标明的采用数计入总人次；选择某张交单即保留“这个数取自哪张单”的出处。</p>
      </section>
    </section>
  </div>
</template>
