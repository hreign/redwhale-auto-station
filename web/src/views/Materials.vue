<template>
  <div>
    <div class="page-header">
      <h1 class="page-title">素材管理</h1>
      <p class="page-subtitle">查看素材库中的图片和视频</p>
    </div>

    <!-- 搜索栏独立卡片 -->
    <div class="card" style="margin-bottom: 24px;">
      <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
        <input type="text" class="form-input" v-model="keyword" placeholder="搜索文件名..." @keyup.enter="load(1)" style="flex: 1; min-width: 200px;">
        <select class="form-input" v-model="type" @change="load(1)" style="width: 120px;">
          <option value="">全部</option>
          <option value="image">图片</option>
          <option value="video">视频</option>
        </select>
        <button class="btn btn-secondary btn-sm" @click="load(1)">搜索</button>
        <button class="btn btn-secondary btn-sm" title="获取最新素材数据" @click="load(page)">刷新</button>
      </div>
    </div>

    <!-- 素材列表（缩略图网格） -->
    <div class="card">
      <div v-if="materials.length > 0" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 16px;">
        <div
          v-for="m in materials"
          :key="m.path"
          style="border: 1px solid var(--border); border-radius: 8px; overflow: hidden; cursor: pointer;"
          @click="preview(m)"
        >
          <div style="width: 100%; height: 120px; position: relative;">
            <img v-if="m.type === 'image'" :src="m.previewUrl" style="width: 100%; height: 100%; object-fit: cover;">
            <div v-else style="width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; background: #f1f5f9; font-size: 40px;">🎬</div>
            <span style="position: absolute; top: 4px; right: 4px; background: rgba(0,0,0,0.6); color: white; font-size: 10px; padding: 2px 6px; border-radius: 4px;">{{ m.ext }}</span>
          </div>
          <div style="padding: 8px;">
            <div style="font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" :title="m.filename">{{ m.filename }}</div>
            <div style="font-size: 10px; color: var(--text-secondary); margin-top: 2px;">{{ formatSize(m.size) }}</div>
          </div>
        </div>
      </div>
      <div v-else class="empty-state">
        <div class="empty-icon">📁</div>
        <p>暂无素材</p>
      </div>

      <div v-if="totalPages > 1" class="pagination">
        <a v-if="page > 1" @click="load(page - 1)">上一页</a>
        <template v-for="p in totalPages" :key="p">
          <span v-if="p === page" class="active">{{ p }}</span>
          <a v-else @click="load(p)">{{ p }}</a>
        </template>
        <a v-if="page < totalPages" @click="load(page + 1)">下一页</a>
      </div>
    </div>

    <!-- 预览弹窗 -->
    <div class="modal" :class="{ show: !!previewItem }">
      <div class="modal-content" style="max-width: 90%;">
        <button class="modal-close" @click="previewItem = null">×</button>
        <h3 style="margin-bottom: 16px; font-size: 18px;">{{ previewItem?.filename }}</h3>
        <div style="text-align: center;">
          <img v-if="previewItem?.type === 'image'" :src="previewItem.previewUrl" alt="preview" style="max-width: 100%; max-height: 70vh;">
          <video v-else-if="previewItem?.type === 'video'" :src="previewItem.previewUrl" controls style="max-width: 100%; max-height: 70vh;"></video>
        </div>
        <div style="margin-top: 16px; color: var(--text-secondary); font-size: 13px;">
          <p>路径: {{ previewItem?.path }}</p>
          <p>大小: {{ formatSize(previewItem?.size) }}</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { api } from '../api'
import { useToast } from '../composables/useToast'

const toast = useToast()

const materials = ref([])
const total = ref(0)
const page = ref(1)
const totalPages = ref(1)
const keyword = ref('')
const type = ref('')

async function load(p = 1) {
  try {
    const res = await api.getMaterials({ keyword: keyword.value, type: type.value, page: p })
    materials.value = res.materials
    total.value = res.total
    page.value = res.page
    totalPages.value = res.totalPages
  } catch (e) {
    toast.show('加载失败: ' + e.message, 'error')
  }
}

function formatSize(bytes) {
  if (!bytes) return '-'
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / 1024 / 1024).toFixed(1) + ' MB'
}

// 预览
const previewItem = ref(null)
function preview(m) {
  previewItem.value = m
}

onMounted(() => load(1))
</script>
