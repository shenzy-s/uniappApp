import fs from 'node:fs'
import path from 'node:path'

export const root = process.cwd()
export const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
export const exists = (file) => fs.existsSync(path.join(root, file))
