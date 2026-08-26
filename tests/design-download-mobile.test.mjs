import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const read = (file) => readFileSync(resolve(file), 'utf8').replace(/^\uFEFF/, '')

const compat = read('pages/design/utils/downloadFileCompat.js')
const designUser = read('pages/design/aiConversation/index.vue')
const designManager = read('pages/design/managerAiConversation/index.vue')
const drawingVersion = read('pages/design/drawingVersion/index.vue')
const standardHardware = read('pages/design/standardHardware/index.vue')

test('设计下载适配器将 App 文件写入公共下载目录并提供私有目录兜底', () => {
  assert.match(compat, /path: '_downloads\/'/)
  assert.match(compat, /source\.copyTo\(directory, fileName/)
  assert.match(compat, /getDirectory\('downloads', \{ create: true \}/)
  assert.match(compat, /App 公共下载目录/)
  assert.match(compat, /路径：\$\{text\(result\.savedPath\)\}/)
})

test('微信小程序下载保存到持久缓存或系统相册并说明可导出位置', () => {
  assert.match(compat, /saveImageToPhotosAlbum/)
  assert.match(compat, /saveWithUni\(tempPath\)/)
  assert.match(compat, /微信小程序本地文件缓存；打开文件后可点右上角/)
  assert.match(compat, /showModal\(\{/)
  assert.match(compat, /title: '下载成功'/)
})

test('设计员和设计主管 AI 下载不再直接报告临时文件已保存', () => {
  for (const page of [designUser, designManager]) {
    assert.match(page, /persistDownloadedFile\(/)
    assert.match(page, /notifyPersistedDownload\(/)
    assert.match(page, /openPersistedDownload\(saved\)/)
    assert.doesNotMatch(page, /success: \(\) => toast\.showSuccessToast\(`\$\{orderDrawingFileName\(item\)\} 已保存`\)/)
  }
})

test('图纸版本和标准件下载复用同一保存适配器', () => {
  assert.match(drawingVersion, /persistDownloadedFile\(/)
  assert.match(drawingVersion, /notifyPersistedDownload\(/)
  assert.match(drawingVersion, /openPersistedDownload\(saved\)/)
  assert.match(standardHardware, /persistDownloadedFile\(/)
  assert.match(standardHardware, /openPersistedDownload\(saved, \{ fileType: 'zip' \}\)/)
})
