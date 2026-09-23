import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const sourceRoots = ['pages', 'components']
const refreshIconPattern = /type\s*=\s*["'](?:refreshempty|refresh|reload)["']/
const refreshClassPattern = /class\s*=\s*["'][^"']*\bapp-refresh-button\b[^"']*["']/

function vueFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) return vueFiles(path)
    return entry.isFile() && entry.name.endsWith('.vue') ? [path] : []
  })
}

function buttonBlocks(source) {
  return source.match(/<button\b(?:(?!<button\b)[\s\S])*?<\/button>/g) || []
}

function visibleButtonText(button) {
  return button.replace(/<[^>]+>/g, '').trim()
}

test('refresh buttons consistently render an icon and a visible refresh label', () => {
  const iconOnly = []
  const textOnly = []
  const unstyled = []

  for (const sourceRoot of sourceRoots) {
    for (const file of vueFiles(join(root, sourceRoot))) {
      const source = readFileSync(file, 'utf8')
      for (const button of buttonBlocks(source)) {
        const visibleText = visibleButtonText(button)
        const hasRefreshIcon = refreshIconPattern.test(button)
        const location = relative(root, file).replaceAll('\\', '/')

        if (hasRefreshIcon && !visibleText) iconOnly.push(location)
        if (visibleText.includes('刷新') && !hasRefreshIcon) textOnly.push(location)
        if (visibleText.includes('刷新') && !refreshClassPattern.test(button)) unstyled.push(location)
      }
    }
  }

  assert.deepEqual(iconOnly, [], `refresh icon buttons need visible labels: ${iconOnly.join(', ')}`)
  assert.deepEqual(textOnly, [], `refresh text buttons need refresh icons: ${textOnly.join(', ')}`)
  assert.deepEqual(unstyled, [], `refresh buttons need unified typography: ${unstyled.join(', ')}`)
})

test('global refresh button typography keeps labels compact beside icons', () => {
  const app = readFileSync(join(root, 'App.vue'), 'utf8')

  assert.match(app, /button\.app-refresh-button\s*\{[^}]*font-size:\s*20rpx\s*!important;[^}]*line-height:\s*1\s*!important;/)
  assert.match(app, /button\.app-refresh-button\s*>\s*text\s*\{[^}]*font-size:\s*20rpx\s*!important;[^}]*line-height:\s*1\s*!important;/)
})
