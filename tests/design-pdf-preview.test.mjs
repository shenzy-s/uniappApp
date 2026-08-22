import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const helperSource = readFileSync(new URL('../pages/design/utils/drawingPreview.js', import.meta.url), 'utf8')
const dialogSource = readFileSync(new URL('../components/drawing-preview-dialog/drawing-preview-dialog.vue', import.meta.url), 'utf8')
const uploadSource = readFileSync(new URL('../pages/design/upload/index.vue', import.meta.url), 'utf8')
const orderSource = readFileSync(new URL('../pages/design/order/index.vue', import.meta.url), 'utf8')

test('图纸公共辅助识别 PDF MIME、扩展名和文件头', () => {
  assert.match(helperSource, /export function drawingContentTypeIsPdf\(contentType\)/)
  assert.match(helperSource, /application\/pdf/)
  assert.match(helperSource, /export function drawingFileIsPdf\(value = ''\)/)
  assert.match(helperSource, /export function drawingResponseIsPdf\(res = \{\}\)/)
  assert.match(helperSource, /export function sniffBlobPdf\(blob\)/)
  assert.match(helperSource, /signature === '%PDF-'/)
})

test('设计上传 H5 PDF 进入共享预览弹窗并提供原图下载', () => {
  assert.match(uploadSource, /<drawing-preview-dialog ref="drawingPreviewDialog" \/>/)
  assert.match(uploadSource, /drawingContentTypeIsPdf\(blob\.type\)/)
  assert.match(uploadSource, /drawingFileIsPdf\(fileName\)/)
  assert.match(uploadSource, /drawingPreviewDialog\.value\?\.open\?\.\(\{[\s\S]*mode: 'pdf'[\s\S]*pdfUrl: objectUrl[\s\S]*releaseUrl: objectUrl/)
})

test('设计订单 H5 PDF 复用共享预览弹窗', () => {
  assert.match(orderSource, /<drawing-preview-dialog ref="drawingPreviewDialog" \/>/)
  assert.match(orderSource, /drawingContentTypeIsPdf\(blob\.type\)/)
  assert.match(orderSource, /drawingFileIsPdf\(fileName\)/)
  assert.match(orderSource, /openDrawingPreviewDialog\(\{[\s\S]*mode: 'pdf'[\s\S]*pdfUrl: objectUrl[\s\S]*releaseUrl: objectUrl/)
})

test('共享图纸弹窗渲染 H5 PDF 并在关闭或卸载时释放资源', () => {
  assert.match(dialogSource, /state\.mode === 'pdf' && state\.pdfUrl[\s\S]*<iframe/)
  assert.match(dialogSource, /downloadOriginal\(\)/)
  assert.match(dialogSource, /releaseDrawingPreviewUrl\(state\.releaseUrl\)/)
  assert.match(dialogSource, /onBeforeUnmount\(/)
})
