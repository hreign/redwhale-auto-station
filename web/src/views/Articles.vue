<template>
  <div>
    <div class="page-header">
      <h1 class="page-title">文章管理</h1>
      <p class="page-subtitle">管理待发布的文章内容</p>
    </div>

    <!-- 搜索与操作按钮独立卡片 -->
    <div class="card" style="margin-bottom: 24px;">
      <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
        <input type="text" class="form-input" v-model="keyword" placeholder="搜索标题或内容..." @keyup.enter="load(1)" style="flex: 1; min-width: 200px;">
        <button class="btn btn-secondary btn-sm" @click="load(1)">搜索</button>
        <button class="btn btn-primary btn-sm" @click="openCreate">新建文章</button>
        <button class="btn btn-secondary btn-sm" @click="showImport = true">导入</button>
      </div>
    </div>

    <!-- 文章列表（只放表格） -->
    <div class="card">
      <div v-if="articles.length > 0" class="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>标题</th>
              <th>原创</th>
              <th>素材</th>
              <th>发布时间</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="a in articles" :key="a.id">
              <td>{{ a.id }}</td>
              <td style="max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">{{ a.title }}</td>
              <td>
                <span v-if="a.isOriginal" class="badge badge-success">原创</span>
                <span v-else class="badge badge-warning">非原创</span>
              </td>
              <td>{{ a.materials.length }} 个</td>
              <td style="white-space: nowrap;">{{ a.scheduledAt || '-' }}</td>
              <td>
                <span v-if="a.published" class="badge badge-success">已发布</span>
                <span v-else-if="!a.materialsValid" class="badge badge-danger" title="素材缺失或未关联">已停用</span>
                <span v-else-if="!a.scheduledAt" class="badge badge-warning">未排期</span>
                <span v-else class="badge badge-secondary">待发布</span>
              </td>
              <td>
                <div style="display: flex; gap: 8px;">
                  <button class="btn btn-secondary btn-sm" @click="openEdit(a)">编辑</button>
                  <button class="btn btn-danger btn-sm" :disabled="deleting === a.id" @click="remove(a)">
                    {{ deleting === a.id ? '删除中...' : '删除' }}
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="empty-state">
        <div class="empty-icon">📝</div>
        <p>暂无文章</p>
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

    <!-- 新建/编辑弹窗 -->
    <div class="modal" :class="{ show: showEditor }">
      <div class="modal-content" style="max-width: 800px;">
        <button class="modal-close" @click="showEditor = false">×</button>
        <h3 style="margin-bottom: 16px; font-size: 18px;">{{ editing ? '编辑文章' : '新建文章' }}</h3>
        <form @submit.prevent="saveArticle">
          <div class="form-group">
            <label class="form-label">标题</label>
            <input type="text" class="form-input" v-model="articleForm.title" placeholder="文章标题" required>
          </div>
          <div class="form-group">
            <label class="form-label">内容</label>
            <textarea class="form-textarea" v-model="articleForm.content" rows="10" placeholder="请输入文章内容..." :required="!editing" :disabled="generating"></textarea>
          </div>

          <!-- AI 生成 -->
          <div class="form-group" v-if="aiConfig">
            <label class="form-label">AI 生成</label>
            <div style="display: flex; gap: 8px; align-items: center;">
              <button
                type="button"
                class="btn btn-ai btn-sm"
                :disabled="!canGenerate"
                @click="startAIGenerate"
              >{{ generating ? '生成中...' : '🤖 AI生成内容' }}</button>
              <span v-if="generating" style="color: var(--text-secondary); font-size: 12px;">请稍候...</span>
            </div>
          </div>

          <!-- 素材选择 -->
          <div class="form-group">
            <label class="form-label">素材选择 <span style="color: var(--danger);">*</span></label>
            <div style="display: flex; gap: 8px; margin-bottom: 8px;">
              <button type="button" class="btn btn-secondary btn-sm" @click="openMaterialPicker">从素材库选择</button>
              <button type="button" class="btn btn-secondary btn-sm" @click="randomSelect" :disabled="loadingMaterials">随机选择</button>
              <span style="color: var(--text-secondary); font-size: 12px; align-self: center;">
                已选 {{ articleForm.materials.length }} 个{{ hasVideo ? '（含视频，只能选1个）' : '' }}
              </span>
            </div>
            <div v-if="articleForm.materials.length === 0" style="color: var(--danger); font-size: 12px; margin-bottom: 8px;">
              请至少选择一个素材
            </div>
            <div v-if="articleForm.materials.length > 0" style="display: flex; flex-wrap: wrap; gap: 8px;">
              <div v-for="(m, i) in articleForm.materials" :key="m.path" style="position: relative; width: 60px; height: 60px; border: 1px solid var(--border); border-radius: 6px; overflow: hidden;">
                <img v-if="m.type === 'image'" :src="m.previewUrl" style="width: 100%; height: 100%; object-fit: cover;">
                <div v-else style="width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; background: #f1f5f9; font-size: 20px;">🎬</div>
                <button type="button" style="position: absolute; top: 0; right: 0; background: rgba(0,0,0,0.6); color: white; border: none; cursor: pointer; font-size: 12px; padding: 0 4px;" @click="articleForm.materials.splice(i, 1)">×</button>
              </div>
            </div>
          </div>

          <!-- 发布时间 -->
          <div class="form-group">
            <label class="form-label">发布时间 <span style="color: var(--danger);">*</span></label>
            <input type="datetime-local" class="form-input" v-model="articleForm.scheduledAt" required>
          </div>

          <div style="display: flex; justify-content: space-between; align-items: center;">
            <div class="switch-wrapper">
              <label class="switch">
                <input type="checkbox" v-model="articleForm.isOriginal">
                <span class="switch-slider"></span>
              </label>
              <span class="switch-label">原创</span>
            </div>
            <div style="display: flex; gap: 8px;">
              <button type="button" class="btn btn-secondary" @click="showEditor = false">取消</button>
              <button type="submit" class="btn btn-primary" :disabled="savingArticle || articleForm.materials.length === 0">{{ savingArticle ? '保存中...' : '保存' }}</button>
            </div>
          </div>
        </form>
      </div>
    </div>

    <!-- 素材选择弹窗（缩略图网格，点击弹出预览框） -->
    <div class="modal" :class="{ show: showMaterialPicker }">
      <div class="modal-content" style="max-width: 900px;">
        <button class="modal-close" @click="showMaterialPicker = false">×</button>
        <h3 style="margin-bottom: 16px; font-size: 18px;">选择素材</h3>
        <div style="display: flex; gap: 8px; margin-bottom: 16px;">
          <input type="text" class="form-input" v-model="pickerKeyword" placeholder="搜索素材..." @keyup.enter="loadPicker" style="flex: 1;">
          <select class="form-input" v-model="pickerType" @change="loadPicker" style="width: 120px;">
            <option value="">全部</option>
            <option value="image">图片</option>
            <option value="video">视频</option>
          </select>
          <button class="btn btn-secondary btn-sm" @click="loadPicker">搜索</button>
          <button class="btn btn-secondary btn-sm" title="获取最新素材数据" @click="loadPicker(pickerPage)">刷新</button>
        </div>
        <div v-if="pickerMaterials.length > 0" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 12px; max-height: 400px; overflow-y: auto;">
          <div
            v-for="m in pickerMaterials"
            :key="m.path"
            style="cursor: pointer; border: 2px solid; border-radius: 8px; overflow: hidden; position: relative;"
            :style="{ borderColor: isSelected(m) ? 'var(--primary)' : 'var(--border)' }"
            @click="openPickerPreview(m)"
          >
            <div style="width: 100%; height: 120px; position: relative;">
              <img v-if="m.type === 'image'" :src="m.previewUrl" style="width: 100%; height: 100%; object-fit: cover;">
              <div v-else style="width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; background: #f1f5f9; font-size: 32px;">🎬</div>
              <span style="position: absolute; bottom: 0; left: 0; right: 0; background: rgba(0,0,0,0.6); color: white; font-size: 10px; padding: 2px 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">{{ m.filename }}</span>
            </div>
            <div v-if="isSelected(m)" style="position: absolute; top: 4px; right: 4px; background: var(--primary); color: white; border-radius: 50%; width: 20px; height: 20px; display: flex; align-items: center; justify-content: center; font-size: 12px;">✓</div>
          </div>
        </div>
        <div v-else class="empty-state" style="padding: 24px;">
          <p>暂无素材</p>
        </div>
        <div v-if="pickerTotalPages > 1" class="pagination" style="margin-top: 16px;">
          <a v-if="pickerPage > 1" @click="loadPicker(pickerPage - 1)">上一页</a>
          <a v-if="pickerPage < pickerTotalPages" @click="loadPicker(pickerPage + 1)">下一页</a>
        </div>
        <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px;">
          <button type="button" class="btn btn-secondary" @click="showMaterialPicker = false">完成</button>
        </div>
      </div>
    </div>

    <!-- 素材预览弹窗（在素材选择弹窗内点击缩略图时弹出） -->
    <div class="modal" :class="{ show: !!pickerPreviewItem }">
      <div class="modal-content" style="max-width: 90%;">
        <button class="modal-close" @click="pickerPreviewItem = null">×</button>
        <h3 style="margin-bottom: 16px; font-size: 18px;">{{ pickerPreviewItem?.filename }}</h3>
        <div style="text-align: center;">
          <img v-if="pickerPreviewItem?.type === 'image'" :src="pickerPreviewItem.previewUrl" alt="preview" style="max-width: 100%; max-height: 60vh;">
          <video v-else-if="pickerPreviewItem?.type === 'video'" :src="pickerPreviewItem.previewUrl" controls style="max-width: 100%; max-height: 60vh;"></video>
        </div>
        <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px;">
          <button type="button" class="btn btn-secondary" @click="pickerPreviewItem = null">关闭</button>
          <button
            type="button"
            class="btn btn-primary"
            @click="confirmPickFromPreview"
          >{{ isSelected(pickerPreviewItem) ? '取消选择' : '选择该素材' }}</button>
        </div>
      </div>
    </div>

    <!-- 导入弹窗 -->
    <div class="modal" :class="{ show: showImport }">
      <div class="modal-content">
        <button class="modal-close" @click="showImport = false">×</button>
        <h3 style="margin-bottom: 16px; font-size: 18px;">导入文章</h3>
        <form @submit.prevent="doImport">
          <div class="form-group">
            <label class="form-label">选择 CSV 文件</label>
            <input type="file" class="form-input" ref="importFile" accept=".csv,.xls,.xlsx" required>
          </div>
          <p style="color: var(--text-secondary); font-size: 12px; margin-bottom: 16px;">
            需包含列：标题(title)、内容(content)、是否原创(is_original)
          </p>
          <div style="display: flex; justify-content: flex-end; gap: 8px;">
            <button type="button" class="btn btn-secondary" @click="showImport = false">取消</button>
            <button type="submit" class="btn btn-primary" :disabled="importing">{{ importing ? '导入中...' : '导入' }}</button>
          </div>
        </form>
      </div>
    </div>

    <!-- AI提示词输入弹窗 -->
    <div class="modal" :class="{ show: showAiPrompt }">
      <div class="modal-content" style="max-width: 500px;">
        <button class="modal-close" @click="showAiPrompt = false">×</button>
        <h3 style="margin-bottom: 12px; font-size: 18px;">输入提示词</h3>
        <div class="form-group">
          <textarea class="form-textarea" v-model="aiPrompt" rows="4" placeholder="请输入你想生成的文章主题或关键词..."></textarea>
        </div>
        <div style="display: flex; justify-content: flex-end; gap: 8px;">
          <button type="button" class="btn btn-secondary" @click="showAiPrompt = false">取消</button>
          <button type="button" class="btn btn-primary" @click="generateWithPrompt">开始生成</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { api } from '../api'
import { useToast } from '../composables/useToast'

const toast = useToast()

const articles = ref([])
const total = ref(0)
const page = ref(1)
const totalPages = ref(1)
const deleting = ref(null)
const keyword = ref('')

async function load(p = 1) {
  try {
    const res = await api.getArticles({ page: p, keyword: keyword.value })
    articles.value = res.articles
    total.value = res.total
    page.value = res.page
    totalPages.value = res.totalPages
  } catch (e) {
    toast.show('加载失败: ' + e.message, 'error')
  }
}

// 新建/编辑
const showEditor = ref(false)
const editing = ref(null)
const savingArticle = ref(false)
const articleForm = reactive({ title: '', content: '', isOriginal: true, materials: [], scheduledAt: '' })

function openCreate() {
  editing.value = null
  articleForm.title = ''
  articleForm.content = ''
  articleForm.isOriginal = true
  articleForm.materials = []
  articleForm.scheduledAt = ''
  showEditor.value = true
  fillNextSchedule()
}

// 新建文章时默认填入按系统配置计算的下一个发布时间
async function fillNextSchedule() {
  try {
    const res = await api.getNextSchedule()
    if (res.scheduledAt) {
      articleForm.scheduledAt = res.scheduledAt.replace(' ', 'T').slice(0, 16)
    }
  } catch {}
}

function openEdit(a) {
  editing.value = a
  articleForm.title = a.title
  articleForm.content = a.content || ''
  articleForm.isOriginal = a.isOriginal
  articleForm.materials = (a.materials || []).map((p) => ({
    path: p,
    previewUrl: `/files/materials/${p}`,
    type: guessType(p),
    filename: p.split('/').pop(),
  }))
  articleForm.scheduledAt = a.scheduledAt ? a.scheduledAt.replace(' ', 'T').slice(0, 16) : ''
  showEditor.value = true
}

function guessType(path) {
  const ext = path.split('.').pop().toLowerCase()
  if (['mp4', 'avi', 'mov'].includes(ext)) return 'video'
  return 'image'
}

const hasVideo = computed(() => articleForm.materials.some((m) => m.type === 'video'))

async function saveArticle() {
  if (!articleForm.title || (!editing.value && !articleForm.content)) {
    toast.show('请填写标题和内容', 'error')
    return
  }
  if (articleForm.materials.length === 0) {
    toast.show('请至少选择一个素材', 'error')
    return
  }
  if (!articleForm.scheduledAt) {
    toast.show('请指定发布时间', 'error')
    return
  }
  savingArticle.value = true
  try {
    const materials = articleForm.materials.map((m) => m.path)
    const scheduledAt = articleForm.scheduledAt ? articleForm.scheduledAt.replace('T', ' ') + ':00' : null
    if (editing.value) {
      await api.updateArticle(editing.value.id, {
        title: articleForm.title,
        content: articleForm.content,
        isOriginal: articleForm.isOriginal,
        materials,
        scheduledAt,
      })
      toast.show('文章已更新')
    } else {
      await api.createArticle({
        title: articleForm.title,
        content: articleForm.content,
        isOriginal: articleForm.isOriginal,
        materials,
        scheduledAt,
      })
      toast.show('文章已创建')
    }
    showEditor.value = false
    await load(page.value)
  } catch (e) {
    toast.show('保存失败: ' + e.message, 'error')
  } finally {
    savingArticle.value = false
  }
}

async function remove(a) {
  if (!confirm(`确定删除这篇文章？`)) return
  deleting.value = a.id
  try {
    await api.deleteArticle(a.id)
    toast.show('文章已删除')
    await load(page.value)
  } catch (e) {
    toast.show('删除失败: ' + e.message, 'error')
  } finally {
    deleting.value = null
  }
}

// 素材选择器
const showMaterialPicker = ref(false)
const pickerKeyword = ref('')
const pickerType = ref('')
const pickerMaterials = ref([])
const pickerPage = ref(1)
const pickerTotalPages = ref(1)
const loadingMaterials = ref(false)
const pickerPreviewItem = ref(null)

async function loadPicker(p = 1) {
  loadingMaterials.value = true
  try {
    const res = await api.getMaterials({ keyword: pickerKeyword.value, type: pickerType.value, page: p })
    pickerMaterials.value = res.materials
    pickerPage.value = res.page
    pickerTotalPages.value = res.totalPages
  } catch (e) {
    toast.show('加载素材失败: ' + e.message, 'error')
  } finally {
    loadingMaterials.value = false
  }
}

function openMaterialPicker() {
  showMaterialPicker.value = true
  loadPicker(1)
}

function isSelected(m) {
  if (!m) return false
  return articleForm.materials.some((x) => x.path === m.path)
}

function openPickerPreview(m) {
  pickerPreviewItem.value = m
}

function confirmPickFromPreview() {
  const m = pickerPreviewItem.value
  if (!m) return
  toggleSelect(m)
  pickerPreviewItem.value = null
}

function toggleSelect(m) {
  // 视频只能选一个，且不能与图片混选
  if (m.type === 'video') {
    if (isSelected(m)) {
      articleForm.materials = articleForm.materials.filter((x) => x.path !== m.path)
    } else {
      articleForm.materials = [m]
    }
    return
  }
  // 图片：如果已选视频则不允许
  if (hasVideo.value) {
    toast.show('已选择视频，无法同时选择图片', 'error')
    return
  }
  if (isSelected(m)) {
    articleForm.materials = articleForm.materials.filter((x) => x.path !== m.path)
  } else {
    articleForm.materials.push(m)
  }
}

// 系统默认配置（随机图片数量范围）
const defaultConfig = ref({ randomImageMin: 3, randomImageMax: 6 })

async function loadDefaultConfig() {
  try {
    const res = await api.getSettings()
    const dc = res.defaultConfig || {}
    if (dc.randomImageMin && dc.randomImageMax) {
      defaultConfig.value = { randomImageMin: dc.randomImageMin, randomImageMax: dc.randomImageMax }
    } else if (dc.randomImageCount) {
      // 兼容旧的单值配置
      defaultConfig.value = { randomImageMin: dc.randomImageCount, randomImageMax: dc.randomImageCount }
    }
  } catch {}
}

async function randomSelect() {
  loadingMaterials.value = true
  try {
    const res = await api.getMaterials({ page: 1, perPage: 200 })
    const all = res.materials
    if (all.length === 0) {
      toast.show('素材库为空', 'error')
      return
    }
    const minCount = Math.max(1, Number(defaultConfig.value.randomImageMin) || 1)
    const maxCount = Math.max(minCount, Number(defaultConfig.value.randomImageMax) || minCount)
    const videos = all.filter((m) => m.type === 'video')
    const images = all.filter((m) => m.type === 'image')
    if (Math.random() < 0.3 && videos.length > 0) {
      articleForm.materials = [videos[Math.floor(Math.random() * videos.length)]]
    } else if (images.length > 0) {
      // 在 [minCount, maxCount] 范围内随机取数量
      const count = Math.min(minCount + Math.floor(Math.random() * (maxCount - minCount + 1)), images.length)
      const shuffled = [...images].sort(() => Math.random() - 0.5)
      articleForm.materials = shuffled.slice(0, count)
    } else if (videos.length > 0) {
      articleForm.materials = [videos[0]]
    }
    toast.show(`已随机选择 ${articleForm.materials.length} 个素材`)
  } catch (e) {
    toast.show('随机选择失败: ' + e.message, 'error')
  } finally {
    loadingMaterials.value = false
  }
}

// 导入
const showImport = ref(false)
const importing = ref(false)
const importFile = ref(null)

async function doImport() {
  const file = importFile.value.files[0]
  if (!file) {
    toast.show('请选择文件', 'error')
    return
  }
  importing.value = true
  try {
    const fd = new FormData()
    fd.append('file', file)
    const res = await api.importArticles(fd)
    toast.show(res.message, res.success ? 'success' : 'error')
    showImport.value = false
    await load(1)
  } catch (e) {
    toast.show('导入失败: ' + e.message, 'error')
  } finally {
    importing.value = false
  }
}

// AI 生成（通过后端代理，避免跨域）
const SYSTEM_PROMPT = '你是一位专业的小红书文案创作助手，只生成正文内容，不需要标题。\n要求：\n1. 内容口语化、亲切，像朋友之间的分享\n2. 适当使用emoji增加表现力\n3. 段落之间用空行分隔\n4. 结尾可加话题标签（如 #护肤 #好物分享）\n5. 字数控制在50-100字左右，如用户有特殊要求则以用户为准\n6. 内容真实可信，避免夸张虚假宣传'

const showAiPrompt = ref(false)
const aiPrompt = ref('')
const generating = ref(false)

const aiConfig = ref(null)

async function loadAiConfig() {
  try {
    const res = await api.getSettings()
    const cfg = res.aiConfig || {}
    if (cfg.baseUrl && cfg.apiKey && cfg.model) {
      aiConfig.value = cfg
    }
  } catch {}
}

const canGenerate = computed(() => {
  if (generating.value) return false
  return articleForm.title.trim() || articleForm.content.trim()
})

function startAIGenerate() {
  if (!aiConfig.value) {
    toast.show('请先在系统配置中设置AI', 'error')
    return
  }
  if (articleForm.content.trim()) {
    if (confirm('是否使用当前内容作为提示词来生成文案？')) {
      const prompt = articleForm.content.trim()
      articleForm.content = ''
      doGenerate(prompt)
    }
  } else {
    aiPrompt.value = ''
    showAiPrompt.value = true
  }
}

function generateWithPrompt() {
  if (!aiPrompt.value.trim()) {
    toast.show('请输入提示词', 'error')
    return
  }
  showAiPrompt.value = false
  articleForm.content = ''
  doGenerate(aiPrompt.value.trim())
}

async function doGenerate(prompt) {
  const cfg = aiConfig.value
  if (!cfg) return
  const userContent = articleForm.title.trim() ? articleForm.title + '\n' + prompt : prompt
  const isStream = cfg.stream !== false
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: userContent },
  ]
  generating.value = true
  articleForm.content = ''
  try {
    if (isStream) {
      // 流式：直接 fetch 后端代理，手动读取 SSE
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages, stream: true }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || res.statusText)
      }
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      while (true) {
        const result = await reader.read()
        if (result.done) break
        buffer += decoder.decode(result.value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''
        for (const line of lines) {
          const trimmed = line.trim()
          if (trimmed.startsWith('data: ')) {
            const data = trimmed.slice(6)
            if (data === '[DONE]') continue
            try {
              const chunk = JSON.parse(data)
              const delta = chunk.choices?.[0]?.delta?.content
              if (delta) articleForm.content += delta
            } catch {}
          }
        }
      }
    } else {
      // 非流式
      const data = await api.aiChat(messages, { stream: false })
      articleForm.content = data.choices?.[0]?.message?.content || ''
    }
  } catch (e) {
    toast.show('AI生成失败: ' + e.message, 'error')
  } finally {
    generating.value = false
  }
}

onMounted(() => {
  load(1)
  loadAiConfig()
  loadDefaultConfig()
})
</script>
