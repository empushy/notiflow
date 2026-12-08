#!/usr/bin/env node
// Build guard: fail if a source file is not valid UTF-8. Vite reads every file as UTF-8, so a file saved as
// Windows-1252 renders its curly quotes and dashes as U+FFFD (the BrandInsights "Load insights" bug, 2026-12).
//   node scripts/check_utf8.mjs [path ...]      default: src, index.html, public
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const EXT = new Set(['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.css', '.json', '.html', '.svg', '.md', '.txt', '.xml'])
const decoder = new TextDecoder('utf-8', { fatal: true })

function walk(p, out = []) {
  if (!fs.existsSync(p)) return out
  if (fs.statSync(p).isFile()) {
    if (EXT.has(path.extname(p).toLowerCase())) out.push(p)
    return out
  }
  for (const ent of fs.readdirSync(p, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name === 'dist') continue
    walk(path.join(p, ent.name), out)
  }
  return out
}

export function badFiles(targets) {
  const bad = []
  for (const t of targets) {
    for (const f of walk(t)) {
      try {
        decoder.decode(fs.readFileSync(f))
      } catch {
        bad.push(path.relative(ROOT, f))
      }
    }
  }
  return bad
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  const targets = (args.length ? args : ['src', 'index.html', 'public']).map((a) => path.resolve(ROOT, a))
  const bad = badFiles(targets)
  if (bad.length) {
    console.error('check_utf8: FAIL - ' + bad.length + ' file(s) are not valid UTF-8 (re-save them as UTF-8):')
    for (const f of bad) console.error('  ' + f)
    process.exit(1)
  }
  console.log('check_utf8: OK')
}
