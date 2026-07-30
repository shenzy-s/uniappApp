const http = require('http')
const fs = require('fs')
const path = require('path')
const { URL } = require('url')

const PORT = Number(process.env.DEV_CORS_PROXY_PORT || 19199)
const ERP_BACKEND_TARGET = process.env.ERP_BACKEND_PROXY_TARGET || 'http://127.0.0.1:9099'
const SCHEDULING_BACKEND_TARGET = process.env.SCHEDULING_BACKEND_PROXY_TARGET || 'http://127.0.0.1:8010'
const AGENT_BACKEND_TARGET = process.env.AGENT_BACKEND_PROXY_TARGET || 'http://127.0.0.1:19080'
const AGENT_BACKEND_FALLBACK_TARGETS = [
  'http://127.0.0.1:19080',
  'http://localhost:19080',
].filter((target, index, list) => target && list.indexOf(target) === index)
const DEFAULT_PROXY_TIMEOUT_MS = positiveInteger(process.env.DEV_CORS_PROXY_TIMEOUT_MS, 30000)
const DESIGN_UPLOAD_PARSE_TIMEOUT_MS = positiveInteger(process.env.DEV_CORS_PROXY_LONG_TIMEOUT_MS, 300000)
const IDEMPOTENT_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])
const DESIGN_UPLOAD_PARSE_PATH = /^\/agent-api\/api\/sessions\/[^/]+\/procurement\/design-upload\/parse\/?$/

const targets = [
  {
    prefix: '/erp-api/scheduling',
    target: ERP_BACKEND_TARGET,
    targetPrefix: '/scheduling',
  },
  { prefix: '/erp-api', target: ERP_BACKEND_TARGET },
  { prefix: '/scheduling-api', target: SCHEDULING_BACKEND_TARGET },
  { prefix: '/agent-api', target: AGENT_BACKEND_TARGET, fallbackTargets: AGENT_BACKEND_FALLBACK_TARGETS },
]

const logFile = path.join(__dirname, 'dev-cors-proxy.log')

function positiveInteger(value, fallback) {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

function log(message) {
  const line = `[${new Date().toISOString()}] ${message}\n`
  fs.appendFile(logFile, line, () => {})
  console.log(message)
}

function setCorsHeaders(req, res) {
  const origin = req.headers.origin || '*'
  res.setHeader('Access-Control-Allow-Origin', origin)
  res.setHeader('Access-Control-Allow-Credentials', 'true')
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,PATCH,OPTIONS')
  res.setHeader(
    'Access-Control-Allow-Headers',
    req.headers['access-control-request-headers'] || 'Authorization,Content-Type,Accept,X-CSRFToken'
  )
  res.setHeader('Access-Control-Max-Age', '600')
  res.setHeader('Vary', 'Origin')
}

function findTarget(pathname) {
  return targets.find((item) => pathname === item.prefix || pathname.startsWith(`${item.prefix}/`))
}

function removeHopByHopHeaders(headers) {
  const next = { ...headers }
  ;[
    'host',
    'connection',
    'content-length',
    'transfer-encoding',
    'access-control-allow-origin',
    'access-control-allow-credentials',
    'access-control-allow-methods',
    'access-control-allow-headers',
    'access-control-max-age',
    'origin',
    'referer',
    'sec-fetch-site',
    'sec-fetch-mode',
    'sec-fetch-dest',
  ].forEach((key) => delete next[key])
  return next
}

function routeTargetUrls(route, sourceUrl) {
  const suffix = sourceUrl.pathname.slice(route.prefix.length) || '/'
  const targetPath = `${route.targetPrefix || ''}${suffix}`
  const targets = [route.target, ...(route.fallbackTargets || [])].filter(Boolean)
  return targets
    .filter((target, index, list) => list.indexOf(target) === index)
    .map((target) => new URL(targetPath + sourceUrl.search, new URL(target)))
}

function proxyTimeoutMs(req) {
  const sourceUrl = new URL(req.url, `http://${req.headers?.host || 'localhost'}`)
  return DESIGN_UPLOAD_PARSE_PATH.test(sourceUrl.pathname)
    ? DESIGN_UPLOAD_PARSE_TIMEOUT_MS
    : DEFAULT_PROXY_TIMEOUT_MS
}

function retryTargetUrls(req, targetUrls) {
  return IDEMPOTENT_METHODS.has(String(req.method || 'GET').toUpperCase())
    ? targetUrls
    : targetUrls.slice(0, 1)
}

function proxyRequest(req, res, targetUrls, body, attempt = 0) {
  const targetUrl = targetUrls[attempt]
  const requestHeaders = {
    ...removeHopByHopHeaders(req.headers),
    host: targetUrl.host,
    origin: `${targetUrl.protocol}//${targetUrl.host}`,
    referer: `${targetUrl.protocol}//${targetUrl.host}/`,
  }
  if (body.length > 0) {
    requestHeaders['content-length'] = Buffer.byteLength(body)
  }

  const proxyReq = http.request(
    targetUrl,
    {
      method: req.method,
      headers: requestHeaders,
      timeout: proxyTimeoutMs(req),
      agent: false,
    },
    (proxyRes) => {
      setCorsHeaders(req, res)
      Object.entries(removeHopByHopHeaders(proxyRes.headers)).forEach(([key, value]) => {
        if (value != null) res.setHeader(key, value)
      })
      res.writeHead(proxyRes.statusCode || 502)
      proxyRes.pipe(res)
    }
  )

  proxyReq.on('timeout', () => {
    proxyReq.destroy(new Error('Proxy request timed out'))
  })

  proxyReq.on('error', (error) => {
    log(`[proxy] ${req.method} ${req.url} -> ${targetUrl.href} failed on attempt ${attempt + 1}: ${error.message}`)
    if (attempt + 1 < targetUrls.length && !res.headersSent) {
      setTimeout(() => proxyRequest(req, res, targetUrls, body, attempt + 1), 120)
      return
    }
    const fallbackPayload = optionalAgentReadFallback(req)
    if (fallbackPayload && !res.headersSent) {
      setCorsHeaders(req, res)
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(fallbackPayload))
      return
    }
    if (!res.headersSent) {
      setCorsHeaders(req, res)
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' })
    }
    res.end(JSON.stringify({ code: 502, msg: error.message, target: targetUrl.href, triedTargets: targetUrls.map((item) => item.href) }))
  })

  proxyReq.end(body)
}

function optionalAgentReadFallback(req) {
  if (req.method !== 'GET') return null
  const sourceUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
  const pathname = sourceUrl.pathname
  if (pathname === '/agent-api/api/ai-todos/me') {
    return {
      source: 'agent_unavailable',
      roleKey: sourceUrl.searchParams.get('roleKey') || '',
      label: '',
      total: 0,
      pendingCount: 0,
      items: [],
    }
  }
  const roleQueuePrefix = '/agent-api/api/sessions/role-queue/'
  if (pathname.startsWith(roleQueuePrefix)) {
    const roleKey = decodeURIComponent(pathname.slice(roleQueuePrefix.length))
    return {
      roleKey,
      label: roleKey,
      pendingCount: 0,
      hasPending: false,
      items: [],
    }
  }
  const sidebarPrefix = '/agent-api/api/sessions/sidebar-summaries/'
  if (pathname.startsWith(sidebarPrefix)) {
    return []
  }
  return null
}

const server = http.createServer((req, res) => {
  setCorsHeaders(req, res)

  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    res.end()
    return
  }

  const sourceUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
  const route = findTarget(sourceUrl.pathname)
  if (!route) {
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ code: 404, msg: `No proxy target for ${sourceUrl.pathname}` }))
    return
  }

  const targetUrls = retryTargetUrls(req, routeTargetUrls(route, sourceUrl))

  const chunks = []
  req.on('data', (chunk) => chunks.push(chunk))
  req.on('end', () => {
    proxyRequest(req, res, targetUrls, Buffer.concat(chunks))
  })
  req.on('error', (error) => {
    log(`[proxy] failed to read ${req.method} ${req.url}: ${error.message}`)
    setCorsHeaders(req, res)
    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ code: 400, msg: error.message }))
  })
})

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', () => {
    log(`dev cors proxy listening on http://localhost:${PORT}`)
  })
}

module.exports = {
  proxyTimeoutMs,
  retryTargetUrls,
}
