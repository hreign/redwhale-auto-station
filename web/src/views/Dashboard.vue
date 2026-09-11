<template>
  <div>
    <div class="page-header">
      <h1 class="page-title">仪表盘</h1>
      <p class="page-subtitle">今日发布概览</p>
    </div>

    <div class="stats-grid" style="margin-bottom: 24px;">
      <div class="stat-card">
        <div class="stat-value">{{ data.successCount }}</div>
        <div class="stat-label">成功发布</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">{{ data.failedCount }}</div>
        <div class="stat-label">发布失败</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">{{ data.totalImages }}</div>
        <div class="stat-label">图片素材</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">{{ data.totalVideos }}</div>
        <div class="stat-label">视频素材</div>
      </div>
    </div>

    <!-- 系统状态：含启用开关 -->
    <div class="card" style="margin-bottom: 24px;">
      <div class="card-header">
        <h3 class="card-title">系统状态</h3>
      </div>
      <div style="display: flex; align-items: center; justify-content: space-between;">
        <div style="display: flex; align-items: center; gap: 12px;">
          <span v-if="data.isEnabled" class="badge badge-success">已启用</span>
          <span v-else class="badge badge-danger">已禁用</span>
          <span style="color: var(--text-secondary); font-size: 14px;">自动发布</span>
        </div>
        <div style="display: flex; align-items: center; gap: 8px;">
          <label class="switch">
            <input type="checkbox" :checked="data.isEnabled" :disabled="toggling" @change="toggleEnabled">
            <span class="switch-slider"></span>
          </label>
          <span style="font-size: 13px; color: var(--text-secondary);">{{ toggling ? '处理中...' : (data.isEnabled ? '开启' : '关闭') }}</span>
        </div>
      </div>
    </div>

    <!-- 快速开始 -->
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">快速开始</h3>
      </div>
      <div style="display: flex; gap: 12px; flex-wrap: wrap;">
        <a class="btn btn-primary" @click="$router.push('/settings')">系统配置</a>
        <a class="btn btn-secondary" @click="$router.push('/articles')">管理文章</a>
        <a class="btn btn-secondary" @click="$router.push('/materials')">管理素材</a>
        <a class="btn btn-secondary" @click="$router.push('/logs')">查看日志</a>
      </div>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, onMounted } from 'vue'
import { api } from '../api'
import { useToast } from '../composables/useToast'

const toast = useToast()
const toggling = ref(false)
const data = reactive({
  successCount: 0,
  failedCount: 0,
  totalImages: 0,
  totalVideos: 0,
  isEnabled: false,
})

async function load() {
  try {
    const res = await api.getDashboard()
    Object.assign(data, res)
  } catch (e) {
    toast.show('加载失败: ' + e.message, 'error')
  }
}

async function toggleEnabled() {
  toggling.value = true
  const next = !data.isEnabled
  try {
    const res = await api.toggleSettings(next)
    data.isEnabled = res.enabled
    toast.show(res.message)
  } catch (e) {
    toast.show('切换失败: ' + e.message, 'error')
  } finally {
    toggling.value = false
  }
}

onMounted(load)
</script>
