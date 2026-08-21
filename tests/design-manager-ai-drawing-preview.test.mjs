import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const source = readFileSync(new URL('../pages/design/managerAiConversation/index.vue', import.meta.url), 'utf8').replace(/\r\n/g, '\n')

test('设计主管 AI 钢料预览复用通用图纸预览流程', () => {
  assert.match(source, /async function previewDrawingFile\(url, options = \{\}\)/)
  assert.ok(source.includes('async function previewDesignImportDrawing(row = {}, column = {})'))
  assert.ok(source.includes('await previewDrawingFile(url, {'))
  assert.match(source, /previewDrawingFile[\s\S]*?const blob = await fetchDrawingBlob\(url\)[\s\S]*?isDxfText\(dxfText\)[\s\S]*?dxfPreviewVisible\.value = true/)
  assert.match(source, /previewDrawingFile[\s\S]*?const res = await downloadOrderDrawingFile\(url\)[\s\S]*?drawingResponseIsDxf\(res\)/)
})
