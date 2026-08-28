import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const read = (file) => readFileSync(resolve(file), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')
const drawingVersion = read('pages/design/drawingVersion/index.vue')
const standardHardware = read('pages/design/standardHardware/index.vue')
const managerConversation = read('pages/design/managerAiConversation/index.vue')

for (const [name, source] of [
  ['图纸版本', drawingVersion],
  ['厂内标准件', standardHardware],
]) {
  test(`${name}在 H5 使用 DXF 查看器并在移动端区分 CAD 文件`, () => {
    assert.match(source, /<!-- #ifdef H5 -->[\s\S]*?<DxfDrawingPreview v-model:visible="dxfPreviewVisible" :url="dxfPreviewUrl" :fileName="dxfPreviewFileName" \/>[\s\S]*?<!-- #endif -->/)
    assert.match(source, /import \{[^}]*(?:fetchDrawingBlob|fetchDrawingResource)[^}]*drawingContentTypeIsImage[^}]*drawingResponseIsDxf[^}]*drawingResponseIsImage[^}]*isDxfText[^}]*sniffBlobImage[^}]*\} from '\.\.\/utils\/drawingPreview'/)
    assert.match(source, /(?:const blob = await fetchDrawingBlob\(url\)|const resource = await fetchDrawingResource\(url\))[\s\S]*?const dxfText = await blob\.text\(\)[\s\S]*?isDxfText\(dxfText\)[\s\S]*?URL\.createObjectURL\(new Blob\(\[dxfText\], \{ type: 'application\/dxf' \}\)\)/)
    assert.match(source, /drawingResponseIsDxf\((?:response|mobileResponse)\)[\s\S]*?当前设备暂不支持(?:预览|渲染)/)
    assert.match(source, /if \(drawingResponseIsDxf\((?:response|mobileResponse)\)\)[\s\S]*?if \(resolvedIsImage === true \|\| resolvedIsImage === null\)/)
  })
}

test('设计主管 AI 返回待办页时重新加载待办', () => {
  assert.match(
    managerConversation,
    /onShow\(\(\) => \{\s+if \(!initialized\.value\) return\s+if \(currentMode\.value === 'todo'\) loadTodoPage\(\)/,
  )
})
