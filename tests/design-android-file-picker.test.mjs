import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

function read(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
}

const picker = read('pages/design/utils/androidFilePicker.js')
const uploadCompat = read('pages/design/api/design/uploadFileCompat.js')
const uploadPage = read('pages/design/upload/index.vue')
const designerPage = read('pages/design/aiConversation/index.vue')
const managerPage = read('pages/design/managerAiConversation/index.vue')

test('design AI file picker supports Android App-Plus content URIs', () => {
  assert.match(picker, /ACTION_OPEN_DOCUMENT/)
  assert.match(picker, /CATEGORY_OPENABLE/)
  assert.match(picker, /getContentResolver\(\)/)
  assert.match(picker, /openInputStream\(uri\)/)
  assert.match(picker, /getMessage/)
  assert.match(picker, /getLocalizedMessage/)
  assert.match(picker, /importClass\(inputStream\)/)
  assert.match(picker, /importClass\(outputStream\)/)
  assert.match(picker, /importClass\(inputChannel\)/)
  assert.match(picker, /importClass\(outputChannel\)/)
  assert.match(picker, /if \(position <= 0\)[\s\S]*?inputStream\.read\(\)/)
  assert.match(picker, /tempFiles:\s*\[\{ path:/)
  assert.match(picker, /chooseMessageFile/)
  assert.match(picker, /chooseFile/)
  // 微信 chooseMessageFile 也要传扩展名（不带点），H5/App 的 chooseFile 保留原写法
  assert.match(picker, /const extension = useMessageFilePicker \? messageFileExtensions\(extensions\) : extensions/)
  assert.match(picker, /if \(extension\.length\) options\.extension = extension/)
  assert.doesNotMatch(picker, /replaceAll/)
  assert.match(uploadPage, /from '\.\.\/utils\/androidFilePicker'/)
  assert.match(uploadPage, /chooseFileCompat\(\{[\s\S]*?extensions: sheetType\.value === 'mold_repair' \? \['\.dxf'\] : \['\.xls', '\.xlsx', '\.csv'\]/)
})

test('shared Android picker remains syntactically valid', () => {
  const source = picker.replaceAll('export function', 'function')
  assert.doesNotThrow(() => new Function(source))
})

test('App-Plus uploads use an explicit multipart file key', () => {
  const source = uploadCompat.replaceAll('export function', 'function')
  assert.doesNotThrow(() => new Function(source))
  assert.match(uploadCompat, /plus\.uploader\.createUpload/)
  assert.match(uploadCompat, /task\.addFile\(path,\s*\{[\s\S]*?key:\s*name/)
  assert.match(uploadCompat, /task\.addData\(/)
  assert.match(uploadCompat, /task\.setRequestHeader\(/)
  for (const api of [read('api/design/upload.js'), read('pages/design/api/design/upload.js'), read('pages/design/api/design/aiConversation.js'), read('pages/design/api/design/managerAiConversation.js')]) {
    assert.match(api, /uploadMultipartFile\(/)
  }
})

test('微信设计分包 API 从同级模块加载上传适配器', () => {
  for (const api of [
    read('pages/design/api/design/aiConversation.js'),
    read('pages/design/api/design/managerAiConversation.js'),
    read('pages/design/api/design/upload.js'),
  ]) {
    assert.match(api, /from '\.\/uploadFileCompat'/)
  }
})

test('both design AI pages use the shared cross-platform picker', () => {
  for (const page of [designerPage, managerPage]) {
    assert.match(page, /from '\.\.\/utils\/androidFilePicker'/)
    assert.match(page, /await chooseFileCompat\(/)
    assert.match(page, /normalizeChosenFile\(result\)/)
    assert.match(page, /uni\.showModal\(\{[\s\S]*?title: '文件选择失败'/)
    assert.match(page, /designUploadFileValidationReason\(sheetType, file\.name\)/)
  }
})
