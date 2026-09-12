<template>
  <div>
    <div class="page-header">
      <h1 class="page-title">系统配置</h1>
      <p class="page-subtitle">配置默认参数与 AI 参数</p>
    </div>

    <!-- Tab 切换 -->
    <div class="card" style="margin-bottom: 24px; padding: 0;">
      <div style="display: flex; border-bottom: 1px solid var(--border);">
        <button
          class="tab-btn"
          :class="{ active: activeTab === 'default' }"
          @click="activeTab = 'default'"
        >默认参数</button>
        <button
          class="tab-btn"
          :class="{ active: activeTab === 'ai' }"
          @click="activeTab = 'ai'"
        >AI 配置</button>
      </div>

      <!-- 默认参数 Tab -->
      <div v-if="activeTab === 'default'" style="padding: 24px;">
        <form @submit.prevent="saveDefault">
          <!-- 时间规则 -->
          <div style="margin-bottom: 24px;">
            <div class="card-header">
              <h3 class="card-title">时间规则 <span style="color: var(--danger);">*</span></h3>
            </div>
            <div style="margin-bottom: 8px;">
              <button type="button" class="btn btn-secondary btn-sm" @click="addTimeRule">+ 新增时段</button>
            </div>
            <p style="color: var(--text-secondary); font-size: 13px; margin-bottom: 16px;">
              配置不同时间段发布不同数量的文章（时间点将在时段内均匀分布）
            </p>

            <div class="tag-rules">
              <div v-for="(rule, i) in defaultForm.timeRules" :key="i" class="tag-rule">
                <label class="form-inline-label">开始</label>
                <input
                  type="time"
                  v-model="rule.start_time"
                  required
                  style="width: 120px;"
                  @change="onTimeChange(rule)"
                >
                <label class="form-inline-label">结束</label>
                <input
                  type="time"
                  v-model="rule.end_time"
                  required
                  style="width: 120px;"
                >
                <label class="form-inline-label">篇数</label>
                <input
                  type="number"
                  v-model.number="rule.count"
                  min="1"
                  required
                  style="width: 80px;"
                >
                <button type="button" class="remove-btn" title="删除" @click="defaultForm.timeRules.splice(i, 1)">×</button>
              </div>
            </div>

            <div v-if="defaultForm.timeRules.length === 0" class="empty-state" style="padding: 24px;">
              <div class="empty-icon">🕐</div>
              <p>暂无时间段配置，点击"新增时段"添加</p>
            </div>
            <p v-if="errors.timeRules" style="color: var(--danger); font-size: 12px; margin-top: 8px;">{{ errors.timeRules }}</p>
          </div>

          <!-- 随机图片数量 -->
          <div style="margin-bottom: 24px;">
            <div class="card-header">
              <h3 class="card-title">随机图片数量 <span style="color: var(--danger);">*</span></h3>
            </div>
            <p style="color: var(--text-secondary); font-size: 13px; margin-bottom: 16px;">
              文章编辑时"随机选择"素材的图片数量范围（最小不能大于最大，不能为 0）
            </p>

            <div class="tag-rules">
              <div class="tag-rule">
                <label class="form-inline-label">最小</label>
                <input
                  type="number"
                  v-model.number="defaultForm.defaultConfig.randomImageMin"
                  min="1"
                  max="20"
                  required
                  style="width: 90px;"
                >
                <label class="form-inline-label">至</label>
                <input
                  type="number"
                  v-model.number="defaultForm.defaultConfig.randomImageMax"
                  min="1"
                  max="20"
                  required
                  style="width: 90px;"
                >
                <label class="form-inline-label">张</label>
              </div>
            </div>

            <p v-if="errors.randomImageRange" style="color: var(--danger); font-size: 12px; margin-top: 8px;">{{ errors.randomImageRange }}</p>
          </div>

          <div style="display: flex; justify-content: flex-end; gap: 12px;">
            <button type="submit" class="btn btn-primary" :disabled="savingDefault">
              {{ savingDefault ? '保存中...' : '保存默认参数' }}
            </button>
          </div>
        </form>
      </div>

      <!-- AI 配置 Tab -->
      <div v-if="activeTab === 'ai'" style="padding: 24px;">
        <form @submit.prevent="saveAi">
          <div class="form-group">
            <label class="form-label">BaseURL</label>
            <input type="text" class="form-input" v-model="aiForm.baseUrl" placeholder="https://api.openai.com">
          </div>
          <div class="form-group">
            <label class="form-label">API Key</label>
            <input type="password" class="form-input" v-model="aiForm.apiKey" placeholder="sk-...">
          </div>
          <div class="form-group">
            <label class="form-label">模型</label>
            <div style="display: flex; gap: 8px;">
              <input type="text" class="form-input" v-model="aiForm.model" placeholder="输入或选择模型名称" style="flex: 1;">
              <button type="button" class="btn btn-secondary btn-sm" :disabled="fetchingModels" @click="openModelPicker" style="white-space:nowrap;">
                {{ fetchingModels ? '获取中...' : '获取模型' }}
              </button>
            </div>
          </div>
          <div class="form-group">
            <div class="switch-wrapper">
              <label class="switch">
                <input type="checkbox" v-model="aiForm.stream">
                <span class="switch-slider"></span>
              </label>
              <span class="switch-label">流式传输（打字机效果）</span>
            </div>
          </div>

          <div style="display: flex; justify-content: flex-end; gap: 12px;">
            <button type="submit" class="btn btn-primary" :disabled="savingAi">
              {{ savingAi ? '保存中...' : '保存 AI 配置' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- 获取模型弹窗 -->
    <div class="modal" :class="{ show: showModelPicker }">
      <div class="modal-content" style="max-width: 500px;">
        <button class="modal-close" @click="closeModelPicker">×</button>
        <h3 style="margin-bottom: 16px; font-size: 18px;">选择模型</h3>
        <div v-if="fetchingModels" class="empty-state" style="padding: 48px;">
          <div class="empty-icon">⏳</div>
          <p>正在加载模型列表...</p>
        </div>
        <div v-else-if="modelList.length > 0" style="max-height: 400px; overflow-y: auto;">
          <div
            v-for="m in modelList"
            :key="m"
            style="padding: 10px 14px; border: 1px solid var(--border); border-radius: 8px; margin-bottom: 8px; cursor: pointer; display: flex; align-items: center; justify-content: space-between;"
            @click="pickModel(m)"
          >
            <span style="font-size: 14px;">{{ m }}</span>
            <span v-if="m === aiForm.model" style="color: var(--primary); font-size: 12px;">当前</span>
          </div>
        </div>
        <div v-else class="empty-state" style="padding: 48px;">
          <div class="empty-icon">📭</div>
          <p>暂无模型，请检查 BaseURL 与 API Key</p>
        </div>
        <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px;">
          <button type="button" class="btn btn-secondary" @click="closeModelPicker">关闭</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, onMounted } from 'vue'
import { api } from '../api'
import { useToast } from '../composables/useToast'

const toast = useToast()

const activeTab = ref('default')

// 默认参数表单
const defaultForm = reactive({
  timeRules: [],
  defaultConfig: { randomImageMin: 3, randomImageMax: 6 },
})
const errors = reactive({ timeRules: '', randomImageRange: '' })
const savingDefault = ref(false)

// AI 配置表单
const aiForm = reactive({ baseUrl: '', apiKey: '', model: '', stream: true })
const savingAi = ref(false)
const fetchingModels = ref(false)
const showModelPicker = ref(false)
const modelList = ref([])

async function load() {
  try {
    const res = await api.getSettings()
    defaultForm.timeRules = (res.timeRules || []).map((r) => ({ ...r }))
    const dc = res.defaultConfig || {}
    // 兼容旧的单值 randomImageCount 配置
    const min = Number(dc.randomImageMin)
    const max = Number(dc.randomImageMax)
    if (min >= 1 && max >= min) {
      defaultForm.defaultConfig.randomImageMin = min
      defaultForm.defaultConfig.randomImageMax = max
    } else if (dc.randomImageCount) {
      defaultForm.defaultConfig.randomImageMin = dc.randomImageCount
      defaultForm.defaultConfig.randomImageMax = dc.randomImageCount
    }
    const cfg = res.aiConfig || {}
    aiForm.baseUrl = cfg.baseUrl || ''
    aiForm.apiKey = cfg.apiKey || ''
    aiForm.model = cfg.model || ''
    aiForm.stream = cfg.stream !== false
  } catch (e) {
    toast.show('加载失败: ' + e.message, 'error')
  }
}

function isValidTime(str) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(str)
}

function getNextHour(timeStr) {
  if (!timeStr || !isValidTime(timeStr)) return '09:00'
  const [hours, minutes] = timeStr.split(':').map(Number)
  const nextHour = (hours + 1) % 24
  return `${String(nextHour).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

function addTimeRule() {
  const last = defaultForm.timeRules[defaultForm.timeRules.length - 1]
  let startTime = '08:00'
  if (last && isValidTime(last.end_time)) {
    startTime = getNextHour(last.end_time)
  }
  defaultForm.timeRules.push({
    start_time: startTime,
    end_time: getNextHour(startTime),
    count: 1,
  })
}

function onTimeChange(rule) {
  if (!isValidTime(rule.start_time)) return
  if (!isValidTime(rule.end_time) || rule.end_time <= rule.start_time) {
    rule.end_time = getNextHour(rule.start_time)
  }
}

function validateTimeRules() {
  errors.timeRules = ''
  let valid = true

  if (defaultForm.timeRules.length === 0) {
    errors.timeRules = '请至少添加一条时间规则'
    return false
  }

  const ranges = []
  for (const r of defaultForm.timeRules) {
    if (!r.start_time || !r.end_time || !r.count) {
      errors.timeRules = '时间规则的所有字段都必填'
      return false
    }
    if (!isValidTime(r.start_time) || !isValidTime(r.end_time)) {
      errors.timeRules = '时间格式不正确，请使用 HH:MM 格式（如 08:00）'
      return false
    }
    if (r.start_time >= r.end_time) {
      errors.timeRules = '开始时间不能晚于或等于结束时间'
      return false
    }
    ranges.push({ start: r.start_time, end: r.end_time })
  }
  for (let i = 0; i < ranges.length; i++) {
    for (let j = i + 1; j < ranges.length; j++) {
      if (ranges[i].start < ranges[j].end && ranges[j].start < ranges[i].end) {
        errors.timeRules = '时间段不能重叠'
        return false
      }
    }
  }
  return true
}

function validateRandomImageRange() {
  errors.randomImageRange = ''
  const min = Number(defaultForm.defaultConfig.randomImageMin)
  const max = Number(defaultForm.defaultConfig.randomImageMax)
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max < 1) {
    errors.randomImageRange = '图片数量不能为 0 或空，请填写 1-20 的整数'
    return false
  }
  if (min > max) {
    errors.randomImageRange = '最小数量不能大于最大数量'
    return false
  }
  return true
}

async function saveDefault() {
  if (!validateTimeRules() || !validateRandomImageRange()) {
    toast.show('请检查表单填写', 'error')
    return
  }
  savingDefault.value = true
  try {
    await api.saveDefaultConfig({
      timeRules: defaultForm.timeRules,
      defaultConfig: {
        randomImageMin: defaultForm.defaultConfig.randomImageMin,
        randomImageMax: defaultForm.defaultConfig.randomImageMax,
      },
    })
    toast.show('默认参数已保存')
  } catch (e) {
    toast.show('保存失败: ' + e.message, 'error')
  } finally {
    savingDefault.value = false
  }
}

async function saveAi() {
  savingAi.value = true
  try {
    await api.saveAiConfig({
      baseUrl: aiForm.baseUrl,
      apiKey: aiForm.apiKey,
      model: aiForm.model,
      stream: aiForm.stream,
    })
    toast.show('AI 配置已保存')
  } catch (e) {
    toast.show('保存失败: ' + e.message, 'error')
  } finally {
    savingAi.value = false
  }
}

async function openModelPicker() {
  if (!aiForm.baseUrl || !aiForm.apiKey) {
    toast.show('请填写 BaseURL 和 API Key', 'error')
    return
  }
  showModelPicker.value = true
  fetchingModels.value = true
  modelList.value = []
  try {
    const res = await api.fetchAiModels(aiForm.baseUrl, aiForm.apiKey)
    modelList.value = res.models || []
  } catch (e) {
    toast.show('获取模型失败: ' + e.message, 'error')
  } finally {
    fetchingModels.value = false
  }
}

function closeModelPicker() {
  showModelPicker.value = false
}

function pickModel(m) {
  aiForm.model = m
  showModelPicker.value = false
  toast.show(`已选择模型: ${m}`)
}

onMounted(load)
</script>

<style scoped>
.tab-btn {
  flex: 1;
  padding: 14px 20px;
  background: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  font-size: 15px;
  font-weight: 500;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.2s ease;
}
.tab-btn:hover {
  color: var(--text);
}
.tab-btn.active {
  color: var(--primary);
  border-bottom-color: var(--primary);
}
.form-inline-label {
  font-size: 13px;
  color: var(--text-secondary);
}
</style>
