import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

// 微信 chooseMessageFile 的 extension 仅在 type 为 file 时生效，取值不带点（如 'xlsx'）；
// 此前共享选择器在小程序端直接不传 extension，导致选择文件时没有类型限制。
function read(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
}
async function load(path) {
  return import(`data:text/javascript;base64,${Buffer.from(read(path)).toString('base64')}`)
}

function mockUni({ messageFile = true, chooseFile = false } = {}) {
  const calls = []
  const record = (api) => (options) => {
    calls.push({ api, options })
    options.success({ tempFiles: [{ path: 'wxfile://tmp/a.xlsx', name: 'a.xlsx' }] })
  }
  globalThis.uni = {
    getSystemInfoSync: () => ({ platform: 'devtools' }),
    ...(messageFile ? { chooseMessageFile: record('chooseMessageFile') } : {}),
    ...(chooseFile ? { chooseFile: record('chooseFile') } : {})
  }
  return calls
}

test('设计模块共享选择器在微信端把扩展名限制传给 chooseMessageFile（不带点）', async () => {
  const picker = await load('pages/design/utils/androidFilePicker.js')
  const calls = mockUni()
  await picker.chooseFileCompat({ extensions: ['.xls', '.XLSX', '.csv', '.xls'] })
  assert.equal(calls[0].api, 'chooseMessageFile')
  assert.equal(calls[0].options.type, 'file')
  assert.deepEqual(calls[0].options.extension, ['xls', 'xlsx', 'csv'])
})

test('设计模块共享选择器在 H5/App 的 chooseFile 保留调用方的带点写法', async () => {
  const picker = await load('pages/design/utils/androidFilePicker.js')
  const calls = mockUni({ messageFile: false, chooseFile: true })
  await picker.chooseFileCompat({ extensions: ['.dxf'] })
  assert.equal(calls[0].api, 'chooseFile')
  assert.deepEqual(calls[0].options.extension, ['.dxf'])
})

test('未指定扩展名时不传 extension，保持原来的全部文件', async () => {
  const picker = await load('pages/design/utils/androidFilePicker.js')
  const calls = mockUni()
  await picker.chooseFileCompat()
  assert.equal('extension' in calls[0].options, false)
})

for (const path of ['pages/exception/utils/filePickerCompat.js', 'pages/quality/utils/filePickerCompat.js']) {
  test(`${path} 在微信端传递扩展名并提供选择后校验`, async () => {
    const picker = await load(path)
    const calls = mockUni()
    await picker.chooseFilesCompat({ count: 3, extensions: picker.QUALITY_STAGE_ATTACHMENT_EXTENSIONS })
    assert.equal(calls[0].api, 'chooseMessageFile')
    assert.equal(calls[0].options.count, 3)
    assert.deepEqual(calls[0].options.extension, [...picker.QUALITY_STAGE_ATTACHMENT_EXTENSIONS])
    assert.equal(picker.fileExtensionAllowed('现场照片.JPG', picker.QUALITY_STAGE_ATTACHMENT_EXTENSIONS), true)
    assert.equal(picker.fileExtensionAllowed('安装包.exe', picker.QUALITY_STAGE_ATTACHMENT_EXTENSIONS), false)
    assert.equal(picker.fileExtensionAllowed('无扩展名', picker.QUALITY_STAGE_ATTACHMENT_EXTENSIONS), false)
    assert.equal(picker.fileExtensionAllowed('任意.exe', []), true, '未指定范围时不拦截')
  })
}

test('品质分发附件范围与网页端 QualityDispatchDialog 一致', async () => {
  const picker = await load('pages/exception/utils/filePickerCompat.js')
  assert.deepEqual([...picker.QUALITY_STAGE_ATTACHMENT_EXTENSIONS].sort(), [
    'avi', 'bmp', 'bz2', 'doc', 'docx', 'gif', 'gz', 'htm', 'html', 'jpeg', 'jpg',
    'mp4', 'pdf', 'png', 'ppt', 'pptx', 'rar', 'rmvb', 'txt', 'xls', 'xlsx', 'zip'
  ])
})

test('品质分发附件的三个入口都按范围过滤并在选择后校验', () => {
  for (const path of [
    'pages/exception/quality-repair/index.vue',
    'pages/quality/components/QualityArchivePopup.vue',
    'pages/quality/components/QualityDispatchPopup.vue'
  ]) {
    const page = read(path)
    assert.match(page, /chooseFilesCompat\(\{ count: [^}]+, extensions: QUALITY_STAGE_ATTACHMENT_EXTENSIONS \}\)/, path)
    assert.match(page, /\.filter\(\(file\) => fileExtensionAllowed\(file\.name, QUALITY_STAGE_ATTACHMENT_EXTENSIONS\)\)/, path)
  }
})

test('品质分发设计弹窗、标准五金、合同、产品导入的微信选择器使用不带点的扩展名', () => {
  const documentPicker = read('pages/design/utils/documentPicker.js')
  assert.match(documentPicker, /const extension = messageFileExtensions\(options\.extensions\)\s*uni\.chooseMessageFile\(\{ count: 1, type: 'file', \.\.\.\(extension\.length \? \{ extension \} : \{\}\)/)
  const hardware = read('pages/design/standardHardware/index.vue')
  assert.match(hardware, /uni\.chooseMessageFile\(\{[\s\S]*?type: 'file',[\s\S]*?extension: PACKAGE_EXTENSIONS,/)
  const contract = read('pages/system/contract/index.vue')
  assert.match(contract, /uni\.chooseMessageFile\(\{ \.\.\.options, type: 'file', extension: allowed \}\)/)
  assert.match(contract, /if \(allowed\.length && !allowed\.includes\(ext\)\)/)
  const productImport = read('agent/pages/product-import/product-import.vue')
  assert.match(productImport, /const PRODUCT_IMPORT_EXTENSIONS = \['csv', 'xlsx', 'xls'\]/)
  assert.match(productImport, /extension: PRODUCT_IMPORT_EXTENSIONS,/)
  assert.match(productImport, /!PRODUCT_IMPORT_EXTENSIONS\.includes\(match\[1\]\)/)
})
