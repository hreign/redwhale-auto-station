<template>
  <div>
    <div class="page-header">
      <h1 class="page-title">发布日志</h1>
      <p class="page-subtitle">查看历史发布记录</p>
    </div>

    <div class="stats-grid" style="margin-bottom: 24px;">
      <div class="stat-card">
        <div class="stat-value">{{ successCount }}</div>
        <div class="stat-label">成功发布</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">{{ failedCount }}</div>
        <div class="stat-label">发布失败</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">{{ timeoutCount }}</div>
        <div class="stat-label">执行超时</div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h3 class="card-title">发布记录</h3>
      </div>

      <div style="display: flex; gap: 4px; margin-bottom: 16px; flex-wrap: wrap;">
        <button class="btn btn-sm" :class="currentStatus ? 'btn-secondary' : 'btn-primary'" @click="filterByStatus(null)">所有状态</button>
        <button class="btn btn-sm" :class="currentStatus === 'success' ? 'btn-primary' : 'btn-secondary'" @click="filterByStatus('success')">成功</button>
        <button class="btn btn-sm" :class="currentStatus === 'failed' ? 'btn-primary' : 'btn-secondary'" @click="filterByStatus('failed')">失败</button>
        <button class="btn btn-sm" :class="currentStatus === 'timeout' ? 'btn-primary' : 'btn-secondary'" @click="filterByStatus('timeout')">超时</button>
      </div>

      <div v-if="logs.length > 0" class="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>文章</th>
              <th>状态</th>
              <th>时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="l in logs" :key="l.id">
              <td>{{ l.id }}</td>
              <td style="max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" :title="l.articleTitle || ''">
                <span v-if="l.articleTitle">{{ l.articleTitle }}</span>
                <span v-else style="color: var(--text-secondary);">-</span>
              </td>
              <td>
                <span v-if="l.status === 'success'" class="badge badge-success">成功</span>
                <span v-else-if="l.status === 'failed'" class="badge badge-danger">失败</span>
                <span v-else class="badge badge-warning">超时</span>
              </td>
              <td style="white-space: nowrap;">{{ shortDate(l.createdAt) }}</td>
              <td>
                <button class="btn btn-secondary btn-sm" @click="openDetail(l)">详情</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="empty-state">
        <div class="empty-icon">📝</div>
        <p>暂无发布记录</p>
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

    <!-- 日志详情弹窗 -->
    <div class="modal" :class="{ show: !!detailItem }">
      <div class="modal-content">
        <button class="modal-close" @click="detailItem = null">×</button>
        <h3 v-if="detailItem" style="margin-bottom: 16px; font-size: 18px;">日志详情 #{{ detailItem.id }}</h3>
        <div v-if="detailItem" style="margin-bottom: 12px;">
          <span style="font-size: 13px; color: var(--text-secondary);">状态：</span>
          <span v-if="detailItem.status === 'success'" class="badge badge-success">成功</span>
          <span v-else-if="detailItem.status === 'failed'" class="badge badge-danger">失败</span>
          <span v-else class="badge badge-warning">超时</span>
          <span style="font-size: 13px; color: var(--text-secondary); margin-left: 16px;">时间：{{ fullDate(detailItem.createdAt) }}</span>
        </div>
        <div v-if="detailItem" style="margin-bottom: 12px; font-size: 13px;">
          <span style="color: var(--text-secondary);">文章：</span>
          <span v-if="detailItem.articleTitle">{{ detailItem.articleTitle }}</span>
          <span v-else style="color: var(--text-secondary);">-</span>
        </div>
        <div v-if="detailItem" style="background: #f8fafc; border-radius: 8px; padding: 16px; max-height: 50vh; overflow-y: auto; white-space: pre-wrap; word-break: break-word; font-size: 14px; line-height: 1.7;">
          {{ detailItem.message || '无详细信息' }}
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

const logs = ref([])
const total = ref(0)
const page = ref(1)
const totalPages = ref(1)
const successCount = ref(0)
const failedCount = ref(0)
const timeoutCount = ref(0)
const currentStatus = ref(null)
const detailItem = ref(null)

async function load(p = 1) {
  try {
    const res = await api.getLogs({ status: currentStatus.value, page: p })
    logs.value = res.logs
    total.value = res.total
    page.value = res.page
    totalPages.value = res.totalPages
    successCount.value = res.successCount
    failedCount.value = res.failedCount
    timeoutCount.value = res.timeoutCount
  } catch (e) {
    toast.show('加载失败: ' + e.message, 'error')
  }
}

function filterByStatus(status) {
  currentStatus.value = status
  load(1)
}

function openDetail(l) {
  detailItem.value = l
}

function shortDate(s) {
  if (!s) return '-'
  const d = new Date(s.replace(' ', 'T'))
  if (isNaN(d.getTime())) return '-'
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  return `${mm}-${dd} ${hh}:${min}`
}

function fullDate(s) {
  if (!s) return '-'
  const d = new Date(s.replace(' ', 'T'))
  if (isNaN(d.getTime())) return '-'
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  const ss = String(d.getSeconds()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`
}

onMounted(() => load(1))
</script>
