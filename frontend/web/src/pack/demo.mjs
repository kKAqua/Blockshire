import {applyPreviewPortraits} from '../estate/portraits.mjs'
// Isolated preview. No wallet, RPC, transaction code or production storage.
import { openPack } from './show.mjs'
import { previewMetadata } from './preview.mjs'
import { drawExamples } from './pools.mjs'

import { catalog } from './catalog.mjs'

// Only this isolated preview uses the new portraits. The archive resolver
// still checks the original ID, category and metadata before displaying them.
applyPreviewPortraits(catalog)
openPack({ nextDemo:drawExamples,loadMetadata:previewMetadata })
