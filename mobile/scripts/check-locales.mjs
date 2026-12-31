/**
 * CI gate: bn.json is the source of truth. Fails the build when en.json is
 * missing a key, carries an extra one, or has left a value identical to the
 * Bangla source (an untranslated paste).
 *
 * Run: npm run i18n:check
 */
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const load = (f) => JSON.parse(readFileSync(resolve(here, '../src/i18n/locales', f), 'utf8'))

const flatten = (obj, prefix = '') =>
  Object.entries(obj).flatMap(([k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k
    return v && typeof v === 'object' ? flatten(v, key) : [[key, v]]
  })

/**
 * Keys that are deliberately identical in both locales. Brand assets are not
 * copy — Teletalk's tagline "আমাদের ফোন" appears in Bangla on the English
 * lockup too, exactly as it does on the corporate brand plate. Keep this list
 * short and justify every entry; it is an exemption from the untranslated
 * check, not a place to park unfinished work.
 */
const INTENTIONALLY_UNTRANSLATED = new Set([])

const bn = new Map(flatten(load('bn.json')))
const en = new Map(flatten(load('en.json')))

const missing = [...bn.keys()].filter((k) => !en.has(k))
const extra = [...en.keys()].filter((k) => !bn.has(k))
const untranslated = [...bn.entries()].filter(
  ([k, v]) =>
    en.has(k) &&
    en.get(k) === v &&
    /[ঀ-৿]/.test(String(v)) &&
    !INTENTIONALLY_UNTRANSLATED.has(k),
)

// A stale exemption is its own bug: it would silence a real miss later.
const staleExemptions = [...INTENTIONALLY_UNTRANSLATED].filter(
  (k) => !bn.has(k) || en.get(k) !== bn.get(k),
)

const report = (title, rows) => {
  if (!rows.length) return 0
  console.error(`\n${title} (${rows.length})`)
  for (const r of rows) console.error(`  - ${Array.isArray(r) ? r[0] : r}`)
  return rows.length
}

// Every key the code names must exist. Templated keys (`item.${id}`) are checked
// by their prefix.
const files = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(resolve(dir, e.name)) : /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [resolve(dir, e.name)] : [],
  )
const source = files(resolve(here, '../src')).map((f) => readFileSync(f, 'utf8')).join('\n')
const roots = new Set([...bn.keys()].map((k) => k.split('.')[0]))
const named = [...source.matchAll(/['"`]([a-z]+)\.([\w.]+)(\$\{)?/g)].filter((m) => roots.has(m[1]))
const unknown = [
  ...new Set(
    named
      .filter((m) => !m[3] && !m[0].startsWith('"'))
      .map((m) => `${m[1]}.${m[2]}`)
      .filter((k) => !bn.has(k) && ![...bn.keys()].some((x) => x.startsWith(k))),
  ),
]
const codes = [...new Set([...source.matchAll(/fail\('(\w+)'/g)].map((m) => `error.${m[1]}`))]
const unsaid = codes.filter((k) => !bn.has(k) && k !== 'error.priceChanged')

const failures =
  report('Named in the code but not in bn.json', unknown) +
  report('Error the service raises without a message', unsaid) +
  report('Missing in en.json', missing) +
  report('Present in en.json but not in bn.json', extra) +
  report('Untranslated — still Bangla in en.json', untranslated) +
  report('Stale exemption in INTENTIONALLY_UNTRANSLATED', staleExemptions)

if (failures) {
  console.error(`\ni18n check failed: ${failures} problem(s).\n`)
  process.exit(1)
}

console.log(`i18n check passed — ${bn.size} keys, bn and en in sync.`)
