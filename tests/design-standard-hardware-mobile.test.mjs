import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const api = readFileSync(resolve('api/design/standardHardware.js'), 'utf8')
const page = readFileSync(resolve('pages/design/standardHardware/index.vue'), 'utf8')
const pagesJson = JSON.parse(readFileSync(resolve('pages.json'), 'utf8'))
const home = readFileSync(resolve('pages/index/index.vue'), 'utf8')
const apiIndex = readFileSync(resolve('api/design/index.js'), 'utf8')

test('厂内标准件接口覆盖网页端全部端点', () => {
  assert.match(api, /\/design\/standard-hardware\/list/)
  assert.match(api, /\/design\/standard-hardware\/preview\?relativePath=/)
  assert.match(api, /\/design\/standard-hardware\/download-folder\?relativePath=/)
  assert.match(api, /\/design\/standard-hardware\/upload/)
  assert.match(api, /\/design\/standard-hardware\/rename/)
  assert.match(api, /http\.delete\(`\/design\/standard-hardware\?\$\{query\}`\)/)
})

test('删除通过查询串传参以兼容各端 DELETE 实现', () => {
  assert.match(api, /const query = `relativePath=\$\{encodeURIComponent\(normalizeText\(relativePath\)\)\}`/)
})

test('上传把 PRT/DWG 放进同一个 multipart 请求并由后端生成 DXF', () => {
  assert.match(api, /uni\.uploadFile\(\{[\s\S]*?files: packageFiles/)
  assert.match(api, /name: 'files'/)
  assert.match(api, /formData: \{ folderName: normalizeText\(folderName\) \}/)
})

test('页面本地校验与后端打包规则一致', () => {
  assert.match(page, /const PACKAGE_EXTENSIONS = \['prt', 'dwg'\]/)
  assert.match(page, /请一次选择 PRT、DWG 两个文件/)
  assert.match(page, /PRT、DWG 两个文件必须使用相同文件名/)
  assert.doesNotMatch(page, /PACKAGE_EXTENSIONS = \['prt', 'dwg', 'dxf'\]/)
  assert.match(page, /文件名必须以 R-BZ- 开头/)
})

test('重命名要求保留 R-BZ 编号与扩展名', () => {
  assert.match(page, /文件名必须包含 R-BZ 标准件编号/)
  assert.match(page, /请保留文件扩展名/)
})

test('页面按标准件权限点控制操作', () => {
  assert.match(page, /design:standardHardware:list/)
  assert.match(page, /hasAnyPermission\(\['design:standardHardware:upload'\]\)/)
  assert.match(page, /hasAnyPermission\(\['design:standardHardware:edit'\]\)/)
  assert.match(page, /hasAnyPermission\(\['design:standardHardware:remove'\]\)/)
})

test('厂内标准件页面已注册进设计分包与首页菜单', () => {
  const designPackage = pagesJson.subPackages.find((item) => item.root === 'pages/design')
  const registered = designPackage.pages.find((item) => item.path === 'standardHardware/index')
  assert.ok(registered, 'standardHardware/index 未注册到 pages/design 分包')
  assert.equal(registered.style.navigationBarTitleText, '厂内标准件维护')

  assert.match(home, /path: '\/pages\/design\/standardHardware\/index'/)
  assert.match(home, /design\/standardHardware\|standardHardware\|DesignStandardHardware\|厂内标准件维护/)
  assert.match(apiIndex, /export \* from '\.\/standardHardware'/)
})

test('设计分包持有与主包一致的接口副本，且被主包忽略', () => {
  // Design pages import '../api/design/*', which resolves inside the subpackage.
  // The upload adapter is kept beside the subpackage API files so WeChat registers
  // it reliably; normalize that deployment-only relative import before comparing.
  const read = (file) => readFileSync(resolve(file), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n')

  const normalizeUploadAdapterPath = (source) => source.replace(
    "from './uploadFileCompat'",
    "from '../../utils/uploadFileCompat'",
  )

  for (const name of ['standardHardware', 'order', 'upload', 'density', 'groupRule']) {
    const subpackageSource = read(`pages/design/api/design/${name}.js`)
    const rootSource = read(`api/design/${name}.js`)
    assert.equal(
      normalizeUploadAdapterPath(subpackageSource),
      normalizeUploadAdapterPath(rootSource),
      `pages/design/api/design/${name}.js 与主包副本不一致`,
    )
  }

  assert.match(page, /from '\.\.\/api\/design\/standardHardware'/)

  const manifest = JSON.parse(read('manifest.json'))
  const ignoredFiles = new Set(
    manifest['mp-weixin'].packOptions.ignore
      .filter((item) => item.type === 'file')
      .map((item) => item.value),
  )
  assert.ok(ignoredFiles.has('api/design/standardHardware.js'))
})

test('预览下载复用带 token 的下载再打开的移动端方案', () => {
  assert.match(page, /downloadDrawingFileCompat\([\s\S]*?Authorization: `Bearer \$\{token\}`/)
  assert.match(page, /uni\.previewImage/)
  assert.match(page, /uni\.openDocument/)
})
