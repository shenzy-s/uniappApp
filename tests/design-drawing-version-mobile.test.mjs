import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const read = (file) => readFileSync(resolve(file), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n')

const api = read('api/design/drawingVersion.js')
const page = read('pages/design/drawingVersion/index.vue')
const home = read('pages/index/index.vue')
const apiIndex = read('api/design/index.js')

test('接口对齐 /design/drawing-version 契约', () => {
  assert.match(api, /\/design\/drawing-version\/list/)
  assert.match(api, /\/design\/drawing-version\/compare/)
  assert.match(api, /http\.get\(`\/design\/drawing-version\/\$\{encodeURIComponent\(drawingId\)\}`\)/)
  assert.match(api, /\/design\/drawing-version\/\$\{encodeURIComponent\(versionId\)\}\/preview/)
  assert.match(api, /\/design\/drawing-version\/\$\{encodeURIComponent\(versionId\)\}\/download/)
  // Must not reuse the outsource split-drawing endpoints.
  assert.doesNotMatch(api, /\/entrust\/drawing/)
})

test('对比接口按 camelCase 传版本 ID', () => {
  assert.match(api, /compare\(fromVersionId, toVersionId\)[\s\S]*?fromVersionId,[\s\S]*?toVersionId,/)
})

test('页面按 design:drawingVersion 权限点与设计角色守卫', () => {
  assert.match(page, /'design:drawingVersion:list'/)
  assert.match(page, /'design:drawingVersion:query'/)
  assert.match(page, /'design:drawingVersion:preview'/)
  assert.match(page, /'design:drawingVersion:download'/)
  // The backend rejects anyone outside these roles.
  assert.match(page, /ACCESS_ROLES = \['admin', 'design_user', 'design_manager'\]/)
  assert.match(page, /authGuard\(ACCESS_PERMISSIONS, ACCESS_ROLES\)/)
})

test('列表渲染当前版本、证据状态与最近变更', () => {
  assert.match(page, /currentVersion/)
  assert.match(page, /historyStatusLabel/)
  assert.match(page, /latestChangeSummary/)
  assert.match(page, /latestChangeStatus/)
  assert.match(page, /submittedName/)
  assert.match(page, /effectiveAt/)
})

test('证据状态与变更状态文案同步网页端', () => {
  assert.match(page, /'incomplete' \? '证据不完整' : '完整'/)
  for (const label of ['草稿', '待审批', '已生效', '文件未变化', '已驳回', '已撤销']) {
    assert.match(page, new RegExp(label), `缺少变更状态文案：${label}`)
  }
})

test('详情四个分页与网页端 tab 一致', () => {
  for (const label of ['正式版本', '变更记录', '关联单据', '通知记录']) {
    assert.match(page, new RegExp(label), `缺少分页：${label}`)
  }
})

test('详情同步网页端的正式版本状态与可见性过滤规则', () => {
  assert.match(page, /availableVersions = computed\([\s\S]*?\['available', 'historical', 'revoked'\]\.includes\(trimText\(row\.status\)\)/)
  assert.match(page, /versionStatusLabel\(row\.versionStatus \|\| row\.status\)/)
  assert.match(page, /currentStatus/)
  assert.match(page, /visibleChanges = computed\([\s\S]*?status !== 'revoked'/)
  assert.match(
    page,
    /visibleRelatedOrders = computed\([\s\S]*?availableVersionIds\.value\.has\(Number\(row\.versionId\)\)/,
  )
  assert.match(
    page,
    /visibleNotifications = computed\([\s\S]*?effectiveExceptionIds\.value\.has\(Number\(row\.exceptionId\)\)/,
  )
})

test('版本对比只在存在前一个有效版本时提供', () => {
  assert.match(page, /v-if="availableVersions\[idx \+ 1\]"/)
  assert.match(page, /openCompare\(availableVersions\[idx \+ 1\], row\)/)
})

test('版本迁移文案处理无正式版本与未生效', () => {
  assert.match(page, /baseVersionNo \? `V\$\{item\.baseVersionNo\}` : '无正式版本'/)
  assert.match(page, /targetVersionNo \? `V\$\{item\.targetVersionNo\}` : '未生效'/)
})

test('生效时间筛选补全整日的 ISO 边界', () => {
  assert.match(page, /startTime = `\$\{queryForm\.startDate\}T00:00:00`/)
  assert.match(page, /endTime = `\$\{queryForm\.endDate\}T23:59:59`/)
})

test('预览下载走带 token 的下载再打开', () => {
  assert.match(page, /downloadDrawingFileCompat\([\s\S]*?Authorization: `Bearer \$\{token\}`/)
  assert.match(page, /uni\.openDocument/)
  assert.match(page, /persistDownloadedFile/)
  assert.match(page, /notifyPersistedDownload/)
})

test('版本状态文案覆盖当前、历史和撤销三类正式版本', () => {
  assert.match(page, /if \(key === 'current' \|\| key === 'available'\) return '当前'/)
  assert.match(page, /if \(key === 'history' \|\| key === 'historical'\) return '历史'/)
  assert.match(page, /if \(key === 'revoked'\) return '已撤销'/)
  assert.match(page, /\(detail\.currentStatus \|\| detail\.current_status\) === 'revoked'/)
})

test('页面已注册进设计分包、首页菜单与接口出口', () => {
  const pagesJson = JSON.parse(read('pages.json'))
  const designPackage = pagesJson.subPackages.find((item) => item.root === 'pages/design')
  const registered = designPackage.pages.find((item) => item.path === 'drawingVersion/index')
  assert.ok(registered, 'drawingVersion/index 未注册到 pages/design 分包')
  assert.equal(registered.style.navigationBarTitleText, '图纸版本')

  assert.match(home, /path: '\/pages\/design\/drawingVersion\/index'/)
  assert.match(home, /design\/drawingVersion\|drawingVersion\|DesignDrawingVersion\|图纸版本/)
  assert.match(apiIndex, /export \* from '\.\/drawingVersion'/)
})

test('设计分包接口副本与主包一致且被主包忽略', () => {
  assert.equal(
    read('pages/design/api/design/drawingVersion.js'),
    read('api/design/drawingVersion.js'),
    'pages/design/api/design/drawingVersion.js 与主包副本不一致',
  )
  assert.match(page, /from '\.\.\/api\/design\/drawingVersion'/)

  const manifest = JSON.parse(read('manifest.json'))
  const ignoredFiles = new Set(
    manifest['mp-weixin'].packOptions.ignore
      .filter((item) => item.type === 'file')
      .map((item) => item.value),
  )
  assert.ok(ignoredFiles.has('api/design/drawingVersion.js'))
})

test('图标与提示文字使用独立的 flex 布局，不拉伸图标', () => {
  const standardHardware = read('pages/design/standardHardware/index.vue')
  const upload = read('pages/design/upload/index.vue')

  assert.match(page, /<uni-icons class="scope-tip-icon"/)
  assert.match(page, /<text class="scope-tip-message"/)
  assert.match(page, /\.scope-tip-icon,\.evidence-warning-icon \{ flex:0 0 auto; \}/)
  assert.doesNotMatch(page, /\.scope-tip text\s*\{/)
  assert.doesNotMatch(page, /\.evidence-warning text\s*\{/)

  assert.match(standardHardware, /<view class="directory-icon">/)
  assert.match(standardHardware, /<view class="directory-content">/)
  assert.match(standardHardware, /<text class="directory-title"/)
  assert.match(standardHardware, /<text class="directory-path"/)
  assert.match(standardHardware, /\.directory-icon \{ flex:0 0 48rpx;/)
  assert.doesNotMatch(standardHardware, /\.directory-tip text\s*\{/)

  assert.match(upload, /<text class="select-input-value"/)
  assert.match(upload, /<uni-icons class="select-input-icon"/)
  assert.match(upload, /<text class="people-filter-value"/)
  assert.match(upload, /<uni-icons class="people-filter-icon"/)
  assert.match(upload, /\.select-input-icon,\.people-filter-icon \{ flex:0 0 auto; \}/)
  assert.doesNotMatch(upload, /\.select-input text\s*\{/)
  assert.doesNotMatch(upload, /\.people-filter text\s*\{/)
})
