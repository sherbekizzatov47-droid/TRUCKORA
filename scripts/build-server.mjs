import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {resolve,dirname} from 'node:path'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const require=createRequire(resolve(root,'frontend/package.json'))
await require('esbuild').build({entryPoints:[resolve(root,'backend/server.js')],outfile:resolve(root,'backend/server.bundle.mjs'),platform:'node',format:'esm',bundle:true,target:'node24',minify:true,legalComments:'eof',banner:{js:"import {createRequire as __cr} from 'node:module'; import {fileURLToPath as __fu} from 'node:url'; import {dirname as __dir} from 'node:path'; const require=__cr(import.meta.url),__filename=__fu(import.meta.url),__dirname=__dir(__filename);"}})
const {copyFileSync}=await import('node:fs')
copyFileSync(resolve(root,'backend/node_modules/unicode-properties/data.trie'),resolve(root,'backend/data.trie'))
