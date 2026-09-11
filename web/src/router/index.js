import { createRouter, createWebHistory } from 'vue-router'
import Dashboard from '../views/Dashboard.vue'
import Settings from '../views/Settings.vue'
import Articles from '../views/Articles.vue'
import Materials from '../views/Materials.vue'
import Logs from '../views/Logs.vue'

const routes = [
  { path: '/', name: 'dashboard', component: Dashboard, meta: { title: '仪表盘' } },
  { path: '/settings', name: 'settings', component: Settings, meta: { title: '发布设置' } },
  { path: '/articles', name: 'articles', component: Articles, meta: { title: '文章管理' } },
  { path: '/materials', name: 'materials', component: Materials, meta: { title: '素材管理' } },
  { path: '/logs', name: 'logs', component: Logs, meta: { title: '发布日志' } },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.afterEach((to) => {
  const base = '小红鲸工作台'
  document.title = to.meta.title ? `${to.meta.title} - ${base}` : base
})

export default router
