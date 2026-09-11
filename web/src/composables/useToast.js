import { reactive } from 'vue'

// 全局 Toast 状态
const toastState = reactive({
  items: [],
})

let _id = 0

export function useToast() {
  function show(message, type = 'success') {
    const id = ++_id
    toastState.items.push({ id, message, type })
    setTimeout(() => {
      remove(id)
    }, 3000)
  }

  function remove(id) {
    const idx = toastState.items.findIndex((t) => t.id === id)
    if (idx !== -1) toastState.items.splice(idx, 1)
  }

  return { state: toastState, show, remove }
}
