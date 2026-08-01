import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const pagesDir = resolve(root, 'pages')

function read(path) {
  return readFileSync(resolve(root, path), 'utf8').trim()
}

function pageRootsWith(filePath) {
  return readdirSync(pagesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((pageRoot) => existsSync(resolve(pagesDir, pageRoot, filePath)))
    .sort()
}

test('subpackage request and app config files re-export the shared source of truth', () => {
  for (const pageRoot of pageRootsWith('api/request.js')) {
    assert.equal(
      read(`pages/${pageRoot}/api/request.js`),
      "export * from '../../../api/request'",
      `${pageRoot} request wrapper should stay shared`,
    )
  }

  for (const pageRoot of pageRootsWith('constants/app.js')) {
    assert.equal(
      read(`pages/${pageRoot}/constants/app.js`),
      "export * from '../../../constants/app'",
      `${pageRoot} app config wrapper should stay shared`,
    )
  }
})
