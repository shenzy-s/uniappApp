import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const appSource = readFileSync(new URL('../App.vue', import.meta.url), 'utf8')
const noticeSource = readFileSync(new URL('../utils/platformNotice.js', import.meta.url), 'utf8')

function loadPlatformNotice(uni) {
  const runnableSource = noticeSource
    .replaceAll('export function', 'function')
    .replaceAll('// #ifdef APP-PLUS || MP', '')
    .replaceAll('// #endif', '')

  return new Function('uni', `${runnableSource}\nreturn { showPlatformNotice, installPlatformNoticeGuard }`)(uni)
}

test('mini-program startup installs the platform notice guard', () => {
  assert.match(appSource, /#ifdef APP-PLUS \|\| MP[\s\S]*installPlatformNoticeGuard\(\)[\s\S]*#endif/)
  assert.match(noticeSource, /export function installPlatformNoticeGuard\(\) \{\s*\/\/ #ifdef APP-PLUS \|\| MP/)
})

test('long and multiline mini-program toasts use a complete modal notice', () => {
  const calls = []
  const uni = {
    showToast: options => calls.push(['toast', options]),
    showModal: options => calls.push(['modal', options]),
  }
  const notice = loadPlatformNotice(uni)

  notice.installPlatformNoticeGuard()
  uni.showToast({ title: '已填写整单异议，请点击提出异议后再确认', icon: 'none' })
  uni.showToast({ title: '审批已通过并完成刷新', icon: 'success' })
  uni.showToast({ title: '第一行\n第二行', icon: 'none' })

  assert.equal(calls.length, 3)
  assert.deepEqual(calls.map(([type]) => type), ['modal', 'modal', 'modal'])
  assert.equal(calls[0][1].content, '已填写整单异议，请点击提出异议后再确认')
  assert.equal(calls[0][1].showCancel, false)
  assert.equal(calls[0][1].confirmText, '知道了')
})

test('short mini-program toasts preserve the original options and behavior', () => {
  const calls = []
  const uni = {
    showToast: options => {
      calls.push(['toast', options])
      return 'toast-result'
    },
    showModal: options => calls.push(['modal', options]),
  }
  const notice = loadPlatformNotice(uni)
  const options = { title: '保存成功', icon: 'success', duration: 1600, mask: true }

  notice.installPlatformNoticeGuard()
  const result = uni.showToast(options)

  assert.equal(result, 'toast-result')
  assert.deepEqual(calls, [['toast', options]])
})
