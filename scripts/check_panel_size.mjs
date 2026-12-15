#!/usr/bin/env node
// Build test (decision 47, 2026-12-14): fail if the built site could reveal how many apps or brands NotiFlow tracks.
//
// This repo is PUBLIC and dist/ is served to every visitor. Brand lists come from the API's typeahead (max 8
// matches, no total), so no static file may carry one. Runs after check_dist_secrets in `npm run build`, and alone:
//   node scripts/check_panel_size.mjs [dir]     scan a build (default: dist)
//   node scripts/check_panel_size.mjs --self-test
// Prints only the file and the rule, never the matched text.
import fs from 'fs'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TEXT_EXT = new Set(['.js', '.mjs', '.cjs', '.html', '.json', '.txt', '.xml', '.csv', '.webmanifest', '.md'])
export const MAX_LIST = 8

// More than MAX_LIST distinct values of one of these in a single file = a brand list shipped in the bundle.
const LIST_RULES = [
  ['brand list (Android package ids)', /\b(?:com|net|org|io|co|uk|ie|de|in|tv|app)\.[a-z]\w*(?:\.[a-z]\w*)+\b/gi],
  ['brand list (slug fields)', /["']?(?:slug|brand_slug)["']?\s*:\s*["']([^"']{1,60})["']/g],
  ['brand list (appName fields)', /["']?(?:appName|app_name)["']?\s*:\s*["']([^"']{1,60})["']/g],
  ['brand list (brand fields)', /["']?brand["']?\s*:\s*["']([^"']{1,60})["']/g],
]
// Package ids the site itself names (its own app, the browser, libraries): not brands we track.
const OWN_PACKAGES = new Set(['com.android.chrome', 'com.empushy.emulator', 'com.google.android.gms'])

// Retired exact totals and total fields (the site shows rounded floors only: "650k+", "45+").
const TOTAL_RULES = [
  ['exact archive total', /(?<![\d.])680[,.]?147(?![\d])/],
  ['brand total', /(?<![\d.,])1,170(?![\d])|\b1,?170\s+(?:brands|apps)\b/i],
  ['brand/app total field', /\b(?:brand_count|total_brands|total_apps|apps_count|n_apps)\b/],
]

export function scanText(text, file = '') {
  const out = []
  for (const [rule, re] of LIST_RULES) {
    const seen = new Set()
    for (const m of text.matchAll(re)) {
      const v = (m[1] ?? m[0]).toLowerCase()
      if (!OWN_PACKAGES.has(v)) seen.add(v)
    }
    if (seen.size > MAX_LIST) out.push({ file, rule })
  }
  for (const [rule, re] of TOTAL_RULES) if (re.test(text)) out.push({ file, rule })
  return out
}

function walk(dir, out = []) {
  for (const n of fs.readdirSync(dir)) {
    const p = path.join(dir, n)
    const st = fs.statSync(p)
    if (st.isDirectory()) walk(p, out)
    else if (TEXT_EXT.has(path.extname(n).toLowerCase()) && st.size < 20 * 1024 * 1024) out.push(p)
  }
  return out
}

export function scanDir(dir) {
  const hits = []
  for (const f of walk(dir)) hits.push(...scanText(fs.readFileSync(f, 'utf8'), path.relative(dir, f)))
  return hits
}

function selfTest() {
  const cases = [
    ['ok: two brands', 'x=[{slug:"a"},{slug:"b"}]', 0],
    ['ok: eight', Array.from({ length: 8 }, (_, i) => `{"slug":"s${i}"}`).join(','), 0],
    ['nine slugs', Array.from({ length: 9 }, (_, i) => `{"slug":"s${i}"}`).join(','), 1],
    ['nine packages', Array.from({ length: 9 }, (_, i) => `com.brand${i}.app`).join(' '), 1],
    ['nine appNames', Array.from({ length: 9 }, (_, i) => `appName:"B${i}"`).join(','), 1],
    ['own packages only', 'com.android.chrome com.empushy.emulator', 0],
    ['exact total', 'from 680,147 pushes', 1],
    ['brand total', 'across 1,170 brands', 1],
    ['total field', 'r.total_brands', 1],
    ['floors are fine', '650k+ notifications from brands across 45+ categories; 0.1170 weight', 0],
  ]
  let bad = 0
  for (const [name, text, want] of cases) {
    const got = scanText(text).length
    if (got !== want) {
      bad++
      console.error(`self-test FAIL ${name}: ${got} hit(s), want ${want}`)
    }
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'panel-'))
  fs.writeFileSync(path.join(tmp, 'a.js'), Array.from({ length: 12 }, (_, i) => `{brand:"B${i}"}`).join(','))
  if (scanDir(tmp).length !== 1) { bad++; console.error('self-test FAIL scanDir') }
  fs.rmSync(tmp, { recursive: true, force: true })
  console.log(`check_panel_size self-test: ${cases.length + 1 - bad}/${cases.length + 1}`)
  return bad ? 1 : 0
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  if (process.argv.includes('--self-test')) process.exit(selfTest())
  const dir = path.resolve(process.argv[2] || path.join(ROOT, 'dist'))
  if (!fs.existsSync(dir)) {
    console.error(`check_panel_size: no such folder ${dir}`)
    process.exit(1)
  }
  const hits = scanDir(dir)
  for (const h of hits) console.error(`check_panel_size: ${h.file}: ${h.rule}`)
  if (hits.length) {
    console.error(`check_panel_size: FAIL (${hits.length}). Brand lists come from the API typeahead (max 8), never the bundle.`)
    process.exit(1)
  }
  console.log(`check_panel_size: OK (${dir})`)
}
