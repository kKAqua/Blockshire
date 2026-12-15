// Isolated preview. No wallet, RPC, transaction code or production storage.
import { openPack } from './show.mjs'
import { previewMetadata } from './preview.mjs'
import { drawExamples } from './pools.mjs'

openPack({ nextDemo:drawExamples,loadMetadata:previewMetadata })
