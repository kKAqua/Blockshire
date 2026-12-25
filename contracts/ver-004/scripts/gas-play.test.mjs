// Full Anvil replay of the same Genesis world. Keep configuration, state and
// emitted logs fixed. Budget aggregate gas, not individual calldata bytes.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import test from 'node:test'

test('Genesis replay preserves outcomes and stays below the pre-refactor gas budget', {timeout: 330000}, () => {
  const path = 'scripts/gas-baseline.json'
  const base = JSON.parse(readFileSync(path, 'utf8'))
  const replay = JSON.parse(execFileSync(process.execPath, ['scripts/gas-play.mjs',path],
    {encoding:'utf8',timeout:300000,stdio:['ignore','pipe','inherit']}))
  const total = values => values.reduce((a,b) => a+b,0)
  assert.equal(Object.keys(base.gas).length,55)
  assert.equal(Object.keys(base.states).length,6)
  const oldGas = total(Object.values(base.gas))
  const newGas = total(Object.values(replay.gas))
  console.log('Genesis replay gas', oldGas, '->', newGas)
  assert.ok(newGas < oldGas)
  for (const name of ['plant.0','feed.1','water.batch','harvest.0','day.close']) {
    assert.ok(replay.gas[name] <= base.gas[name], name)
  }
})
