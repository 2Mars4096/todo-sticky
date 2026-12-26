// Runs the Playwright browser checks (tests/browser/check-*.cjs) one after another against a running
// Vite dev server, keeps going after a failure, and exits non-zero if any check failed.
// Usage: TODO_TEST_URL=http://localhost:5199 node scripts/run-browser-checks.cjs [check-name ...]
// See tests/helpers/browser-fixture.cjs for PLAYWRIGHT_MODULE, CHROME_EXECUTABLE and CHROMIUM_ARGS.
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '..')
const timeoutMs = Number(process.env.BROWSER_CHECK_TIMEOUT_MS || 600000)
const requested = process.argv.slice(2).map(name => name.replace(/^tests\/(browser\/)?/, '').replace(/\.cjs$/, ''))
const checks = requested.length ? requested : fs.readdirSync(path.join(root, 'tests/browser'))
  .filter(file => /^check-.*\.cjs$/.test(file)).map(file => file.replace(/\.cjs$/, '')).sort()

const failed = []
for (const check of checks) {
  const started = Date.now()
  console.log(`\n${check}`)
  const result = spawnSync(process.execPath, [path.join(root, 'tests/browser', `${check}.cjs`)], { cwd: root, stdio: 'inherit', timeout: timeoutMs })
  const seconds = ((Date.now() - started) / 1000).toFixed(1)
  if (result.status === 0) console.log(`ok ${check} (${seconds}s)`)
  else {
    failed.push(check)
    console.log(`FAILED ${check} (${seconds}s${result.error ? `, ${result.error.code || result.error.message}` : ''})`)
  }
}
console.log(`\n${checks.length - failed.length}/${checks.length} browser checks passed`)
if (failed.length) {
  console.log(`Failed: ${failed.join(', ')}`)
  process.exit(1)
}
