const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const root=fs.mkdtempSync(path.join(os.tmpdir(),'sticky-release-test-'))
try {
  for (const [runner,name] of [['macos-latest','Sticky Todo.app.tar.gz'],['ubuntu-22.04','sticky_2.1.0_amd64.AppImage'],['windows-latest','Sticky Todo_2.1.0_x64-setup.exe']]) {
    const dir=path.join(root,'in',runner,'release','bundle');fs.mkdirSync(dir,{recursive:true})
    fs.writeFileSync(path.join(dir,name),'fixture');fs.writeFileSync(path.join(dir,name+'.sig'),'signature-fixture')
  }
  fs.writeFileSync(path.join(root,'in','ubuntu-22.04','release','bundle','control.tar.gz'),'internal Debian file')
  let result=spawnSync(process.execPath,['scripts/release/prepare-update-release.cjs',path.join(root,'in'),path.join(root,'out')],{encoding:'utf8'})
  assert.equal(result.status,0,result.stderr)
  result=spawnSync(process.execPath,['scripts/release/validate-update-manifest.cjs',path.join(root,'out','latest.json')],{encoding:'utf8'})
  assert.equal(result.status,0,result.stderr)
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'out','latest.json')))
  assert.equal(manifest.platforms['darwin-aarch64'].url,manifest.platforms['darwin-x86_64'].url)
  assert.ok(manifest.platforms['darwin-aarch64'].url.endsWith('/Sticky.Todo.app.tar.gz'))
  assert.ok(!fs.existsSync(path.join(root,'out','control.tar.gz')))
  for (const entry of Object.values(manifest.platforms)) {
    const name = new URL(entry.url).pathname.split('/').pop()
    assert.match(name, /^[A-Za-z0-9._-]+$/)
    assert.ok(fs.existsSync(path.join(root,'out',name)))
    assert.ok(fs.existsSync(path.join(root,'out',name+'.sig')))
  }
  const release = { tagName: `v${manifest.version}`, isDraft: true, assets: [] }
  for (const url of new Set(Object.values(manifest.platforms).map(entry => entry.url))) {
    const name = new URL(url).pathname.split('/').pop()
    release.assets.push({ name, url: url.replace(`/v${manifest.version}/`, '/untagged-draft/'), state: 'uploaded', size: 100 })
    release.assets.push({ name: name + '.sig', state: 'uploaded', size: 50 })
  }
  const checkAssets = () => {
    fs.writeFileSync(path.join(root, 'assets.json'), JSON.stringify(release))
    return spawnSync(process.execPath, ['scripts/release/validate-release-assets.cjs', path.join(root, 'out', 'latest.json'), path.join(root, 'assets.json')], { encoding: 'utf8' })
  }
  assert.equal(checkAssets().status, 0, 'Draft temporary URLs must be accepted after asset-name validation')
  release.isDraft = false
  assert.notEqual(checkAssets().status, 0, 'Published temporary URLs must be rejected')
  for (const asset of release.assets) if (asset.url) asset.url = asset.url.replace('/untagged-draft/', `/v${manifest.version}/`)
  assert.equal(checkAssets().status, 0, 'Published URLs must match')
  release.assets[0].name = 'renamed.archive'
  assert.notEqual(checkAssets().status, 0, 'Renamed assets must be rejected')
  fs.unlinkSync(path.join(root,'in','windows-latest','release','bundle','Sticky Todo_2.1.0_x64-setup.exe.sig'))
  result=spawnSync(process.execPath,['scripts/release/prepare-update-release.cjs',path.join(root,'in'),path.join(root,'bad')],{encoding:'utf8'})
  assert.notEqual(result.status,0)
  manifest.platforms['linux-x86_64'].url='https://example.org/fake.AppImage'
  fs.writeFileSync(path.join(root,'out','latest.json'),JSON.stringify(manifest))
  result=spawnSync(process.execPath,['scripts/release/validate-update-manifest.cjs',path.join(root,'out','latest.json')],{encoding:'utf8'})
  assert.notEqual(result.status,0)
  console.log('Passed release manifest checks: platform coverage, universal Mac mapping, upload-safe asset names, package-internal exclusion, missing signatures, and foreign URL rejection')
} finally { fs.rmSync(root,{recursive:true,force:true}) }
