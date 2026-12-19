import { DatabaseSync } from 'node:sqlite'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import seeds from '../genesis.json' with { type: 'json' }
import catalog from '../../../nft/components/catalog.json' with { type: 'json' }
import { unpackFiles } from './bundle.mjs'
import { canonical } from './validation.mjs'
import { freezeDesign } from './archive.mjs'
import { cleanName, editionFor, normalizeBackground, tokenFor } from '../public/generations.mjs'

export const assets = fileURLToPath(new URL('../../../nft/ver-002/characters/genesis/', import.meta.url))
export const defaultData = fileURLToPath(new URL('../data/studio.sqlite', import.meta.url))
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
export class StudioError extends Error {
  constructor(status, message) { super(message); this.status = status }
}
function ensure(ok, message, status = 400) {
  if (!ok) throw new StudioError(status, message)
}

export function openLibrary(filename = defaultData) {
  mkdirSync(dirname(filename), {recursive: true})
  const db = new DatabaseSync(filename)
  db.exec(`PRAGMA busy_timeout = 4000;
    CREATE TABLE IF NOT EXISTS revisions (
      generation INTEGER NOT NULL, id INTEGER NOT NULL, revision INTEGER NOT NULL,
      design TEXT NOT NULL, bundle BLOB NOT NULL,
      PRIMARY KEY(generation, id, revision)
    ) STRICT;`)
  const insert = db.prepare(`INSERT INTO revisions (generation,id,revision,design,bundle)
    SELECT ?,?,?,?,? WHERE COALESCE(
      (SELECT max(revision) FROM revisions WHERE generation=? AND id=?),0)=?`)
  const put = (look, bytes, expected) => {
    const {generation, id, revision} = look
    return insert.run(generation, id, revision, JSON.stringify(look), bytes, generation, id, expected).changes
  }
  // Import only missing slots. A new checkout must never reset a local revision.
  try {
    db.exec('BEGIN IMMEDIATE')
    const present = db.prepare('SELECT 1 FROM revisions WHERE generation=1 AND id=? LIMIT 1')
    for (const [id, seed] of seeds.entries()) {
      if (present.get(id)) continue
      const bytes = new Uint8Array(readFileSync(join(assets, seed.file)))
      ensure(hash(bytes) === seed.sha256, 'Checksum failed for ' + seed.file)
      const files = unpackFiles(bytes)
      const meta = JSON.parse(new TextDecoder().decode(files[id + '.json']))
      const {tokenId, generation, revision, name, attributes, backgroundColor, components, savedAt, catalogVersion} = meta
      ensure(tokenId === id && generation === 1 && tokenFor(generation, id), 'Invalid Genesis slot')
      ensure(files[meta.image] && files[meta.motion] && files[meta.sprite_sheet], 'Incomplete Studio ZIP')
      const look = {id,generation,revision,name,components,traits:attributes,backgroundColor,savedAt,catalogVersion,
        sha256:seed.sha256,...(meta.fixed ? {fixed:true} : {})}
      ensure(put(look, bytes, 0), 'Could not import ' + seed.file)
    }
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    db.close()
    throw error
  }
  const list = db.prepare('SELECT design FROM revisions WHERE generation=? ORDER BY id, revision DESC')
  const select = db.prepare('SELECT design,bundle FROM revisions WHERE generation=? AND id=? AND revision=?')
  return {
    list(generation) {
      ensure(editionFor(generation), 'Unknown generation')
      const looks = list.all(generation).map(row => JSON.parse(row.design))
      return {generation, looks, look:looks.find(r => r.id === 0) ?? null}
    },
    asset(generation, id, revision, file) {
      const edition = editionFor(generation)
      ensure(edition && tokenFor(generation, id), 'Unknown design', 404)
      const names = {portrait:id+'.png', sheet:id+'-sheet.png', motion:id+'-motion.json',
        metadata:id+'.json', bundle:'BlockShire-'+edition.label+'-'+id+'-r'+revision+'.zip'}
      ensure(Object.hasOwn(names, file), 'Unknown export', 404)
      const row = select.get(generation, id, revision)
      ensure(row, 'Unknown revision', 404)
      ensure(hash(row.bundle) === JSON.parse(row.design).sha256, 'Damaged archive', 500)
      const name = names[file]
      return {name, data:file==='bundle' ? row.bundle : unpackFiles(row.bundle)[name]}
    },
    async save(input) {
      ensure(input && typeof input === 'object', 'Missing selection')
      const {generation,id,baseRevision,components:inputParts} = input
      const edition = editionFor(generation), token = tokenFor(generation,id)
      ensure(edition && token, 'Select a token and generation')
      ensure(Number.isSafeInteger(baseRevision) && baseRevision >= 0 &&
        Number.isSafeInteger(baseRevision + 1), 'Invalid revision')
      const name = cleanName(input.name), backgroundColor = normalizeBackground(input.backgroundColor)
      ensure(name && backgroundColor, 'Check name and background')
      let components
      if (token.fixed) {
        ensure(inputParts?.race?.code === token.code && Object.keys(inputParts).length === 1, 'Fixed race only')
        components = {race:{code:token.code,name:token.race}}
      } else {
        components = canonical(inputParts)
        ensure(components, 'Invalid component selection')
      }
      ensure(components.race.code === token.code || input.acceptedBase === true, 'Review the selected race')
      const design = {generation,id,name,backgroundColor,components,revision:baseRevision+1,
        savedAt:new Date().toISOString(),catalogVersion:catalog.version,...(token.fixed ? {fixed:true} : {})}
      const {meta,bytes,digest} = await freezeDesign(edition,token,design)
      const look = {...design,traits:meta.attributes,sha256:digest}
      // One SQLite statement commits the snapshot and its recipe together.
      ensure(put(look, bytes, baseRevision), 'A newer revision exists. Review it before saving.', 409)
      return {look}
    },
    backup(path) {
      ensure(!existsSync(path), 'Choose a new backup filename')
      mkdirSync(dirname(path), {recursive:true})
      db.prepare('VACUUM INTO ?').run(path)
    },
    close: () => db.close()
  }
}
