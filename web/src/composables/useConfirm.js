import { reactive } from 'vue'

// 全局确认弹窗状态
const confirmState = reactive({
  visible: false,
  title: '确认操作',
  message: '确定要执行此操作吗？',
  callback: null,
})

export function useConfirm() {
  function show(title, message, callback) {
    confirmState.title = title
    confirmState.message = message
    confirmState.callback = callback
    confirmState.visible = true
  }

  function ok() {
    if (confirmState.callback) confirmState.callback()
    confirmState.visible = false
    confirmState.callback = null
  }

  function cancel() {
    confirmState.visible = false
    confirmState.callback = null
  }

  return { state: confirmState, show, ok, cancel }
}
