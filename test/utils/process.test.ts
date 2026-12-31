import {expect} from 'chai'

import {formatCommand, quoteArg, runProcess} from '../../src/utils/process.js'
import {validateContainerName, validateIntegerRange, validateModuleName, validateSafePath} from '../../src/utils/validation.js'

describe('process utils', () => {
  it('leaves safe args unquoted', () => {
    expect(formatCommand('npx', ['degit', 'a/b#main', '/tmp/x'])).to.equal('npx degit a/b#main /tmp/x')
  })

  it('quotes paths with spaces and metacharacters', () => {
    expect(quoteArg('/tmp/my dir')).to.equal("'/tmp/my dir'")
    expect(quoteArg('a; rm -rf /')).to.equal("'a; rm -rf /'")
    expect(quoteArg("it's")).to.equal(String.raw`'it'\''s'`)
    expect(quoteArg('')).to.equal("''")
  })

  it('passes metacharacters as a literal single argument without a shell', async () => {
    const evil = 'a b; echo pwned $(id) `id` | cat'
    const {stdout} = await runProcess('node', ['-e', 'process.stdout.write(JSON.stringify(process.argv.slice(1)))', evil])
    expect(JSON.parse(stdout)).to.deep.equal([evil])
  })

  it('does not interpret shell syntax in the executable name', async () => {
    let failed = false
    try {
      await runProcess('echo hi; echo pwned', [])
    } catch {
      failed = true
    }

    expect(failed).to.equal(true)
  })
})

describe('validators', () => {
  it('validates container and module names', () => {
    expect(validateContainerName('dhti-langserve-1')).to.equal(true)
    for (const bad of ['a b', 'a;b', '-x', '$(id)', '']) {
      expect(validateContainerName(bad)).to.equal(false)
      expect(validateModuleName(bad)).to.equal(false)
    }
  })

  it('validates paths and integer ranges', () => {
    expect(validateSafePath('/tmp/my dir')).to.equal(true)
    expect(validateSafePath('-rf')).to.equal(false)
    expect(validateSafePath('a\0b')).to.equal(false)
    expect(validateIntegerRange(5, 1, 10)).to.equal(true)
    expect(validateIntegerRange('11', 1, 10)).to.equal(false)
    expect(validateIntegerRange('1.5', 1, 10)).to.equal(false)
  })
})
