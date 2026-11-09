#!/usr/bin/env node
/**
 * 微信小程序包体积校验（预览/上传前的硬闸门）。
 *
 * 微信限制：主包 ≤ 2MB，单个分包 ≤ 2MB，全部包合计 ≤ 20MB。
 * 开发运行产物（dev）不做压缩，体积约为发行产物（build）的 2 倍，
 * 因此本脚本默认只校验发行产物，dev 产物仅用于定位体积构成。
 *
 * 用法：
 *   node scripts/check-mp-size.mjs                       # 校验发行产物
 *   node scripts/check-mp-size.mjs --dir unpackage/dist/dev/mp-weixin
 *   node scripts/check-mp-size.mjs --top 15 --json
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const DEFAULT_DIR = 'unpackage/dist/build/mp-weixin';
const MB = 1024 * 1024;

function parseArgs(argv) {
  const options = {
    dir: DEFAULT_DIR,
    mainLimit: 2,
    subLimit: 2,
    totalLimit: 20,
    top: 10,
    json: false
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--json') options.json = true;
    else if (arg === '--dir') options.dir = argv[++index];
    else if (arg === '--top') options.top = Number(argv[++index]) || 10;
    else if (arg === '--main-limit') options.mainLimit = Number(argv[++index]) || 2;
    else if (arg === '--sub-limit') options.subLimit = Number(argv[++index]) || 2;
    else if (arg === '--total-limit') options.totalLimit = Number(argv[++index]) || 20;
    else if (!arg.startsWith('-')) options.dir = arg;
  }
  return options;
}

function sizeOf(target) {
  let stat;
  try {
    stat = statSync(target);
  } catch (error) {
    return 0;
  }
  if (stat.isFile()) return stat.size;
  let total = 0;
  for (const entry of readdirSync(target, { withFileTypes: true })) {
    total += sizeOf(path.join(target, entry.name));
  }
  return total;
}

function walkFiles(root, skipPrefixes, base = root, out = []) {
  for (const entry of readdirSync(base, { withFileTypes: true })) {
    const full = path.join(base, entry.name);
    const relative = path.relative(root, full).split(path.sep).join('/');
    if (entry.isDirectory()) {
      if (skipPrefixes.some((prefix) => relative === prefix || relative.startsWith(prefix + '/'))) continue;
      walkFiles(root, skipPrefixes, full, out);
    } else {
      out.push({ file: relative, size: statSync(full).size });
    }
  }
  return out;
}

function mb(bytes) {
  return Number((bytes / MB).toFixed(2));
}

function check(options) {
  const root = path.resolve(process.cwd(), options.dir);
  const appJsonPath = path.join(root, 'app.json');
  if (!existsSync(appJsonPath)) {
    throw new Error(`未找到 ${path.relative(process.cwd(), appJsonPath)}，请先执行 HBuilderX 发行编译`);
  }
  const appJson = JSON.parse(readFileSync(appJsonPath, 'utf8'));
  const roots = (appJson.subPackages || appJson.subpackages || []).map((item) => item.root.replace(/\/$/, ''));
  const total = sizeOf(root);
  const packages = roots
    .map((item) => ({ name: item, size: sizeOf(path.join(root, item)) }))
    .sort((left, right) => right.size - left.size);
  const subTotal = packages.reduce((sum, item) => sum + item.size, 0);
  const main = total - subTotal;
  const mainFiles = walkFiles(root, roots).sort((left, right) => right.size - left.size);

  const failures = [];
  if (main > options.mainLimit * MB) {
    failures.push(`主包 ${mb(main)}MB 超过 ${options.mainLimit}MB`);
  }
  for (const item of packages) {
    if (item.size > options.subLimit * MB) {
      failures.push(`分包 ${item.name} ${mb(item.size)}MB 超过 ${options.subLimit}MB`);
    }
  }
  if (total > options.totalLimit * MB) {
    failures.push(`总体积 ${mb(total)}MB 超过 ${options.totalLimit}MB`);
  }

  // packOptions.ignore 是「主包与分包重复副本去重」手段：被忽略的代码文件上传时会被
  // 剔除，前提是分包内已有同名副本。这里只提示，避免误删这份有意的去重配置。
  const projectConfigPath = path.join(root, 'project.config.json');
  const warnings = [];
  if (existsSync(projectConfigPath)) {
    const projectConfig = JSON.parse(readFileSync(projectConfigPath, 'utf8'));
    const ignored = (projectConfig?.packOptions?.ignore || [])
      .filter((entry) => entry?.type === 'file' && /\.(js|json|wxml|wxss)$/i.test(entry.value))
      .map((entry) => entry.value)
      .filter((value) => existsSync(path.join(root, value)));
    if (ignored.length) {
      warnings.push(`packOptions.ignore 中的代码文件仍在产物内（上传时剔除，需确认分包内已有副本）：${ignored.length} 个`);
    }
  }

  return {
    dir: path.relative(process.cwd(), root) || '.',
    total, main, packages, mainFiles, failures, warnings,
    limits: { main: options.mainLimit, sub: options.subLimit, total: options.totalLimit }
  };
}

const options = parseArgs(process.argv.slice(2));
let result;
try {
  result = check(options);
} catch (error) {
  console.error(`[check-mp-size] ${error.message}`);
  process.exit(2);
}

if (options.json) {
  console.log(JSON.stringify({
    dir: result.dir,
    totalMB: mb(result.total),
    mainMB: mb(result.main),
    packages: result.packages.map((item) => ({ name: item.name, mb: mb(item.size) })),
    topMainFiles: result.mainFiles.slice(0, options.top).map((item) => ({ file: item.file, kb: Math.round(item.size / 1024) })),
    failures: result.failures,
    warnings: result.warnings
  }, null, 2));
} else {
  console.log(`检查目录：${result.dir}`);
  console.log(`主包　：${mb(result.main)}MB / ${result.limits.main}MB`);
  console.log(`分包　：${result.packages.length} 个，合计 ${mb(result.packages.reduce((sum, item) => sum + item.size, 0))}MB`);
  console.log(`总　计：${mb(result.total)}MB / ${result.limits.total}MB`);
  console.log('最大的分包：');
  for (const item of result.packages.slice(0, 5)) {
    console.log(`  ${String(mb(item.size)).padStart(5)}MB  ${item.name}`);
  }
  console.log('主包最大文件：');
  for (const item of result.mainFiles.slice(0, options.top)) {
    console.log(`  ${String(Math.round(item.size / 1024)).padStart(6)}KB  ${item.file}`);
  }
  for (const warning of result.warnings) console.warn(`[warn] ${warning}`);
}

if (result.failures.length) {
  for (const failure of result.failures) console.error(`[fail] ${failure}`);
  console.error('[check-mp-size] 体积超限：请使用 HBuilderX「发行 → 小程序-微信」产物，或按方案继续拆分主包。');
  process.exit(1);
}
if (!options.json) console.log('[check-mp-size] 通过');
