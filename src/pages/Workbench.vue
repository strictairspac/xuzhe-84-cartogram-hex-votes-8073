<script setup lang="ts">
import { computed, ref } from 'vue'
import { meta } from '../core/workspace'
import { controls, scenarios } from '../domain/controls'
import { adoptedCount, adoptionTotal } from '../core/sheets'
import { useWorkspace, workspace } from '../store'
import FieldInput from '../components/FieldInput.vue'
import ResultPanel from '../components/ResultPanel.vue'
import ScenarioPicker from '../components/ScenarioPicker.vue'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const scenarioIndex = ref(0)
const values = ref({ ...scenarios[0].values })
const excluded = ref<string[]>([])
const error = ref('')
const running = ref(false)
const run = computed(() => app.state.runs[0])
const totalAdopted = computed(() => adoptionTotal(app.state.adoptions))

function choose(index: number) {
  scenarioIndex.value = index
  values.value = { ...scenarios[index].values }
  error.value = ''
}
function toggle(id: string) {
  excluded.value = excluded.value.includes(id) ? excluded.value.filter(value => value !== id) : [...excluded.value, id]
}
async function submit() {
  if (running.value) return
  running.value = true
  error.value = ''
  try {
    const selected = app.state.items.filter(item => !excluded.value.includes(item.id)).map(item => item.id)
    error.value = await workspace.run(values.value, scenarios[scenarioIndex.value].name, selected)
  } finally {
    running.value = false
  }
}
function weightOf(itemId: string) {
  const item = app.state.items.find(candidate => candidate.id === itemId)
  return item ? adoptedCount(app.state.adoptions, item) : 0
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[2]" hint="选择方案与输入记录，生成可以复核的结果。总人次只认类目行上标明的采用数。" />
    <div class="work-grid">
      <form class="panel" novalidate @submit.prevent="submit">
        <h2>演算方案</h2><ScenarioPicker :active="scenarioIndex" @choose="choose" />
        <div class="form-grid compact">
          <FieldInput v-for="field in controls" :key="field.key" :field="field" :value="values[field.key] ?? ''"
            @change="values[field.key] = $event" />
        </div>
        <p class="adoption-total" data-testid="workbench-adopted-total">
          本次计入总人次：<strong>{{ totalAdopted }}</strong> 人次
          <span>（仅已标明「采用数」的类目；未标明的 {{ app.state.items.length }} 个类目按 0）</span>
          <RouterLink class="app-link" to="/records">去类目人次标明 / 核对单号</RouterLink>
        </p>
        <fieldset class="checklist"><legend>输入记录</legend>
          <label v-for="item in app.state.items" :key="item.id" class="check-item">
            <input type="checkbox" :checked="!excluded.includes(item.id)" @change="toggle(item.id)" />
            <span class="check-name">{{ item.name }}</span>
            <small v-if="app.state.adoptions[item.id]" class="check-adopt">采用 {{ weightOf(item.id) }} · 单号 {{ app.state.adoptions[item.id].sheetNo }}</small>
            <small v-else class="check-zero">未标明 · 计 0</small>
          </label>
        </fieldset>
        <div class="actions"><AppButton primary type="submit" :loading="running" :disabled="app.state.role === 'reader' || running">{{ running ? '计算中…' : meta.action }}</AppButton>
          <RouterLink v-if="run" class="app-link" to="/handoff">转到{{ meta.modules[3] }}</RouterLink>
        </div>
        <p v-if="error" class="feedback" role="alert">{{ error }}</p>
      </form>
      <ResultPanel v-if="run" :result="run.result" />
      <section v-else class="panel"><h2>等待演算</h2><p>{{ meta.method }}</p></section>
    </div>
  </main>
</template>
