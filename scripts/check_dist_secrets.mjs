#!/usr/bin/env node
// Build test: fail if a non-public env name or a key-shaped string reaches dist/.
//
// This repo is PUBLIC and dist/ is served to every visitor. Only VITE_* vars are public
// (vite.config.js envPrefix). Runs after `vite build` (npm run build) and on its own:
//   node scripts/check_dist_secrets.mjs [dir]     scan a build (default: dist)
//   node scripts/check_dist_secrets.mjs --self-test
// Never prints a matched value: only the file, the rule and the env NAME.
import fs from 'fs'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TEXT_EXT = new Set(['.js', '.mjs', '.cjs', '.css', '.html', '.json', '.txt', '.map', '.svg', '.xml', '.webmanifest', '.csv', '.md'])

// VITE_* names that must never reach the bundle even though Vite would allow it. VITE_NOTIFLOW_API_KEY was an API
// key read by the browser (removed 2026-12-08: /web/* needs no key). Its name or value in dist/ fails the build.
const NOT_PUBLIC_VITE = ['VITE_NOTIFLOW_API_KEY']

// Vite inlines this object (every VITE_* value) when code reads import.meta.env bare or reads a name missing from
// PUBLIC_ENV in vite.config.js. Fail on it: an unrelated VITE_* var set in Vercel would ship with it.
const ENV_OBJECT_RE = /\{\s*["']?BASE_URL["']?\s*:\s*["'][^"']*["']\s*,\s*["']?MODE["']?\s*:/g

// Env names that only show up in a bundle when an env object was copied in.
const DENY_NAMES = [
  'USERPROFILE', 'COMPUTERNAME', 'APPDATA', 'LOCALAPPDATA', 'ALLUSERSPROFILE', 'USERDOMAIN', 'LOGONSERVER',
  'SHLVL', 'INIT_CWD', 'NODE_OPTIONS', 'SSH_AUTH_SOCK', 'SSH_ASKPASS', 'GIT_ASKPASS',
  'OPENAI_API_KEY', 'OPENROUTER_API_KEY', 'ANTHROPIC_API_KEY', 'GITHUB_TOKEN', 'GH_TOKEN', 'NPM_TOKEN',
  'MONGO_URI', 'MONGODB_URI', 'DATABASE_URL', 'AUTH0_CLIENT_SECRET', 'SENTRY_AUTH_TOKEN',
  ...NOT_PUBLIC_VITE,
]
const DENY_PREFIXES = ['VERCEL_', 'NOW_', 'TURBO_', 'npm_config_', 'npm_lifecycle_', 'npm_package_', 'AWS_',
  'STRIPE_', 'FIREBASE_', 'GOOGLE_APPLICATION', 'RENDER_', 'CLAUDE_', 'ANTHROPIC_', 'OPENAI_', 'MONGO']

// Key-shaped strings. Built from parts so this file does not trip secret scanners itself.
const KEY_PATTERNS = [
  ['openai-style key', '(?<![A-Za-z0-9_-])s' + 'k-(?:proj-|or-v1-|ant-)?[A-Za-z0-9_-]{20,}'],
  ['stripe key', '(?:s' + 'k|r' + 'k|p' + 'k)_(?:live|test)_[A-Za-z0-9]{10,}'],
  ['stripe webhook secret', 'wh' + 'sec_[A-Za-z0-9]{10,}'],
  ['aws access key', 'AK' + 'IA[0-9A-Z]{16}'],
  ['github token', '(?:gh[pousr]_[A-Za-z0-9]{30,}|github' + '_pat_[A-Za-z0-9_]{20,})'],
  ['google api key', 'AI' + 'za[0-9A-Za-z_-]{35}'],
  ['slack token', 'xo' + 'x[abprs]-[A-Za-z0-9-]{10,}'],
  ['private key block', '-----BEGIN [A-Z ]*PRIVATE' + ' KEY-----'],
  ['service account json', '"private' + '_key(?:_id)?"\\s*:'],
  ['credentialed connection string', '(?:mongodb(?:\\+srv)?|postgres(?:ql)?|mysql|redis)://[^\\s"\'/:@]+:[^\\s"\'@]+@'],
  ['64-hex key (NotiFlow api key shape)', '(?<![0-9a-fA-F])[0-9a-f]{64}(?![0-9a-fA-F])'],
]

const SECRET_NAME = /(KEY|TOKEN|SECRET|PASS|PRIVATE|CREDENTIAL|AUTH|DSN|_URI|COOKIE|SESSION)/i

// Build-system vars whose NAME looks secret but whose VALUE is public by design, so a value match is not a leak.
// TURBO_CI_VENDOR_ENV_KEY: set by Vercel's build image to the framework's public env prefix (e.g. "VITE_..."),
// a string that appears in every Vite bundle. Seen failing the Vercel build of 05c1765 (2026-12-07).
const PUBLIC_VALUE_NAMES = new Set(['TURBO_CI_VENDOR_ENV_KEY'])

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Object-key form: NAME:"..."  "NAME":"..."  'NAME':  NAME: `...`
function keyRe(nameSource) {
  return new RegExp(`(?:^|[^A-Za-z0-9_$])["']?(${nameSource})["']?\\s*:\\s*["'\`]`, 'g')
}

function parseDotenv(file) {
  const out = {}
  if (!fs.existsSync(file)) return out
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)
    if (m) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
  }
  return out
}

// Build-time env: the process env plus any .env* files next to package.json.
export function buildEnv(root = ROOT, procEnv = process.env) {
  const env = {}
  for (const f of fs.existsSync(root) ? fs.readdirSync(root) : []) {
    if (f === '.env' || f.startsWith('.env.')) Object.assign(env, parseDotenv(path.join(root, f)))
  }
  return { ...env, ...procEnv }
}

function walk(dir, files = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name)
    if (ent.isDirectory()) walk(p, files)
    else if (TEXT_EXT.has(path.extname(ent.name).toLowerCase())) files.push(p)
  }
  return files
}

export function scan(dir, env = buildEnv()) {
  const findings = []
  const isPublic = (name) => name.startsWith('VITE_') && !/(SECRET|PRIVATE|PASSWORD)/i.test(name) && !NOT_PUBLIC_VITE.includes(name)
  // Values of public VITE_* vars may appear (that is what VITE_ means); everything else may not.
  const publicValues = new Set(Object.entries(env).filter(([k, v]) => isPublic(k) && v).map(([, v]) => v))

  const denyRes = [
    ['env name', keyRe(DENY_NAMES.map(escapeRe).join('|'))],
    ['env name (prefix)', keyRe(`(?:${DENY_PREFIXES.map(escapeRe).join('|')})[A-Za-z0-9_]*`)],
  ]
  const buildNames = Object.keys(env).filter((k) => !isPublic(k) && k.includes('_') && k.length >= 6)
  if (buildNames.length) denyRes.push(['build env name', keyRe(buildNames.map(escapeRe).join('|'))])

  const secretValues = Object.entries(env)
    .filter(([k, v]) => !isPublic(k) && !PUBLIC_VALUE_NAMES.has(k) && v && v.length >= 8 && SECRET_NAME.test(k) && !publicValues.has(v))
  const keyRes = KEY_PATTERNS.map(([label, src]) => [label, new RegExp(src, 'g')])

  for (const file of walk(dir)) {
    const text = fs.readFileSync(file, 'utf8')
    const rel = path.relative(dir, file)
    for (const [rule, re] of denyRes) {
      re.lastIndex = 0
      const names = new Set()
      for (const m of text.matchAll(re)) names.add(m[1])
      for (const name of names) findings.push({ file: rel, rule, detail: name })
    }
    for (const [name, value] of secretValues) {
      const escaped = JSON.stringify(value).slice(1, -1)
      if (text.includes(value) || text.includes(escaped)) findings.push({ file: rel, rule: 'secret env value', detail: name })
    }
    ENV_OBJECT_RE.lastIndex = 0
    if (ENV_OBJECT_RE.test(text)) findings.push({ file: rel, rule: 'inlined import.meta.env object', detail: 'pin the name in vite.config.js PUBLIC_ENV or stop reading import.meta.env bare' })
    for (const [rule, re] of keyRes) {
      re.lastIndex = 0
      let n = 0
      for (const m of text.matchAll(re)) if (!publicValues.has(m[0])) n += 1
      if (n) findings.push({ file: rel, rule: 'key-shaped string: ' + rule, detail: `${n} match(es)` })
    }
  }
  return findings
}

function report(findings, dir) {
  if (!findings.length) {
    console.log(`check_dist_secrets: OK (${dir})`)
    return 0
  }
  console.error(`check_dist_secrets: FAIL - ${findings.length} finding(s) in ${dir} (values not shown):`)
  for (const f of findings) console.error(`  ${f.file}: ${f.rule}: ${f.detail}`)
  console.error('dist/ is public. Only VITE_* vars may reach the bundle; see vite.config.js.')
  return 1
}

function selfTest() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dist-secrets-'))
  const put = (name, body) => {
    fs.mkdirSync(path.join(tmp, name), { recursive: true })
    fs.writeFileSync(path.join(tmp, name, 'a.js'), body)
  }
  const fakeHex = 'ab'.repeat(32)
  const fakeOpenai = 's' + 'k-' + 'x'.repeat(30)
  const env = { VITE_PUBLIC_HEX_ID: 'cd'.repeat(32), VITE_NOTIFLOW_API_KEY: 'ef'.repeat(32), VITE_AUTH0_DOMAIN: 'example.auth0.com', MY_SECRET_TOKEN: 'zz-not-real-123456', TURBO_CI_VENDOR_ENV_KEY: 'VITE_PUBLIC_PREFIX_X', PATH: '/usr/bin' }
  put('clean', `const e={NODE_ENV:"production"};const k="${env.VITE_PUBLIC_HEX_ID}";const d="DATE",t={TIME:"HH:mm"};`)
  put('apikeyvalue', `const k="${env.VITE_NOTIFLOW_API_KEY}";`)
  put('apikeyname', 'var e={VITE_NOTIFLOW_API_KEY:"x"};')
  put('envobject', 'var e={BASE_URL:"/",MODE:"production",DEV:!1,PROD:!0,SSR:!1};')
  put('envdump', 'var e={USERPROFILE:"C:\\\\Users\\\\x",VERCEL_OIDC_TOKEN:"x",NODE_ENV:"production"};')
  put('buildname', 'var e={"MY_SECRET_TOKEN":"redacted"};')
  put('value', `var a="${env.MY_SECRET_TOKEN}";`)
  put('hex', `var a="${fakeHex}";`)
  put('openai', `var a="${fakeOpenai}";`)
  // Vercel sets TURBO_CI_VENDOR_ENV_KEY to a public prefix that appears in every Vite bundle: not a leak.
  put('vercelprefix', `var a="VITE_PUBLIC_PREFIX_X";`)
  const cases = [['clean', 0], ['apikeyvalue', 1], ['apikeyname', 1], ['envobject', 1], ['envdump', 2], ['buildname', 1], ['value', 1], ['hex', 1], ['openai', 1], ['vercelprefix', 0]]
  let ok = true
  for (const [name, want] of cases) {
    const got = scan(path.join(tmp, name), env)
    const pass = want === 0 ? got.length === 0 : got.length >= want
    console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}: ${got.length} finding(s)${pass ? '' : ' ' + JSON.stringify(got)}`)
    ok = ok && pass
  }
  fs.rmSync(tmp, { recursive: true, force: true })
  return ok ? 0 : 1
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--self-test')) process.exit(selfTest())
  const dir = path.resolve(process.argv[2] || path.join(ROOT, 'dist'))
  if (!fs.existsSync(dir)) {
    console.error(`check_dist_secrets: ${dir} not found (run vite build first)`)
    process.exit(2)
  }
  process.exit(report(scan(dir), dir))
}
