<template>
  <div id="toast-container" class="toast-container">
    <div
      v-for="t in toast.state.items"
      :key="t.id"
      class="toast"
      :class="'toast-' + t.type"
    >
      <span style="font-weight: 700; margin-right: 4px;">{{ icon(t.type) }}</span>
      {{ t.message }}
    </div>
  </div>

  <!-- 确认弹窗 -->
  <div
    id="confirm-modal"
    class="modal"
    :class="{ show: confirm.state.visible }"
  >
    <div class="modal-content" style="max-width: 400px;">
      <h3 style="margin-bottom: 12px; font-size: 18px;">{{ confirm.state.title }}</h3>
      <p style="margin-bottom: 20px; color: var(--text-secondary); font-size: 14px;">
        {{ confirm.state.message }}
      </p>
      <div style="display: flex; justify-content: flex-end; gap: 8px;">
        <button type="button" class="btn btn-secondary" @click="confirm.cancel()">取消</button>
        <button type="button" class="btn btn-danger" @click="confirm.ok()">确定</button>
      </div>
    </div>
  </div>

  <div class="layout">
    <aside class="sidebar">
      <div class="logo">
        <div class="logo-icon">
          <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40" fill="none">
            <rect width="40" height="40" rx="10" fill="#ff2442" />
            <g transform="translate(8, 8)">
              <circle cx="12" cy="13" r="9" fill="#ffffff" />
              <path d="M 3 13 A 9 9 0 0 0 21 13" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" />
              <circle cx="8" cy="12" r="1.2" fill="#ff2442" />
              <circle cx="16" cy="12" r="1.2" fill="#ff2442" />
              <circle cx="4" cy="14" r="1" fill="#ff2442" opacity="0.3" />
              <circle cx="20" cy="14" r="1" fill="#ff2442" opacity="0.3" />
              <path d="M 10.5 14.5 Q 12 15.5 13.5 14.5" stroke="#ff2442" stroke-width="1" stroke-linecap="round" fill="none" />
              <path d="M 12 4 C 10 4 9 1 7 1 C 5 1 5 3 5 3 C 7 3 9 5 12 5 C 15 5 17 3 19 3 C 19 3 19 1 17 1 C 15 1 14 4 12 4 Z" fill="#ffffff" />
              <circle cx="12" cy="0.5" r="0.8" fill="#ffffff" />
              <circle cx="9.5" cy="1.5" r="0.6" fill="#ffffff" />
              <circle cx="14.5" cy="1.5" r="0.6" fill="#ffffff" />
            </g>
          </svg>
        </div>
        <div class="logo-text">小红鲸工作台</div>
      </div>
      <nav class="nav">
        <a
          v-for="item in navItems"
          :key="item.path"
          class="nav-item"
          :class="{ active: isActive(item) }"
          @click="go(item.path)"
        >
          <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" v-html="item.icon"></svg>
          {{ item.label }}
        </a>
      </nav>
    </aside>
    <main class="main">
      <router-view />
    </main>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router'
import { useToast } from './composables/useToast'
import { useConfirm } from './composables/useConfirm'

const router = useRouter()
const toast = useToast()
const confirm = useConfirm()

// 暴露给全局，便于子组件使用
window.__toast = toast.show
window.__confirm = confirm.show

const navItems = [
  {
    path: '/',
    label: '仪表盘',
    icon: '<rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect>',
  },
  {
    path: '/settings',
    label: '系统配置',
    icon: '<circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>',
  },
  {
    path: '/articles',
    label: '文章管理',
    icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line>',
  },
  {
    path: '/materials',
    label: '素材管理',
    icon: '<rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline>',
  },
  {
    path: '/logs',
    label: '发布日志',
    icon: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline>',
  },
]

function isActive(item) {
  if (item.path === '/') return router.currentRoute.value.path === '/'
  return router.currentRoute.value.path.startsWith(item.path)
}

function go(path) {
  router.push(path)
}

function icon(type) {
  if (type === 'success') return '✓'
  if (type === 'error') return '✕'
  return 'ℹ'
}
</script>
