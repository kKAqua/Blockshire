import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { assets, openLibrary, StudioError } from './lib/storage.mjs'

const root = fileURLToPath(new URL('./public/', import.meta.url))
const shared = new Set(['Genesis-Components-v29.zip','Genesis-Portraits.png','Genesis-Views.png'])
const types = {'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8',
  '.json':'application/json','.css':'text/css','.png':'image/png','.ttf':'font/ttf',
  '.txt':'text/plain; charset=utf-8','.zip':'application/zip'}
function number(text) {
  if (!/^(0|[1-9][0-9]*)$/.test(text) || !Number.isSafeInteger(Number(text))) {
    throw new StudioError(400,'Invalid identifier')
  }
  return Number(text)
}
export async function start({port=4177, database}={}) {
  const library = openLibrary(database)
  let origin
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('X-Frame-Options','DENY')
    const json = (status, data) => {
      res.writeHead(status,{'Content-Type':'application/json'})
      res.end(JSON.stringify(data))
    }
    const send = (file, data) => {
      res.writeHead(200,{'Content-Type':types[extname(file)]})
      res.end(data)
    }
    try {
      if ('http://'+req.headers.host !== origin || (req.headers.origin && req.headers.origin!==origin))
        throw new StudioError(403,'Local access only')
      const {pathname, searchParams:p} = new URL(req.url,origin)
      if (req.method==='POST' && pathname==='/api/genesis') {
        if (req.headers.origin!==origin || req.headers['x-studio-action']!=='finalize' ||
            req.headers['content-type']?.split(';')[0]!=='application/json') throw new StudioError(403,'Use Finalize')
        const chunks=[]
        let size=0
        for await (const chunk of req) {
          size+=chunk.length
          if (size>8192) throw new StudioError(413,'Selection too large')
          chunks.push(chunk)
        }
        let input
        try {input=JSON.parse(Buffer.concat(chunks).toString())} catch {throw new StudioError(400,'Invalid JSON')}
        return json(201,await library.save(input))
      }
      if (req.method!=='GET') throw new StudioError(405,'Unsupported method')
      if (pathname==='/api/genesis') {
        const generation=number(p.get('generation')??'1')
        if (!p.has('file')) return json(200,library.list(generation))
        const {name,data}=library.asset(generation,number(p.get('id')),number(p.get('revision')),p.get('file'))
        const mode=p.get('file')==='portrait' && !p.has('download') ? 'inline':'attachment'
        res.setHeader('Content-Disposition',mode+'; filename="'+name.replace(/[^a-zA-Z0-9_.-]/g,'_')+'"')
        return send(name,data)
      }
      const file=pathname==='/'?'index.html':pathname.slice(1)
      if (!/^[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(file) || !Object.hasOwn(types,extname(file)))
        throw new StudioError(404,'Unknown file')
      return send(file,await readFile(join(shared.has(file)?assets:root,file)))
    } catch (err) {
      const status = err instanceof StudioError?err.status:err.code==='ENOENT'?404:500
      if (status===500) console.error(err)
      json(status,{error:err instanceof StudioError?err.message:'Could not read or save the requested file.'})
    }
  })
  server.on('close',()=>library.close())
  await new Promise((ok,fail)=>server.once('error',fail).listen(port,'127.0.0.1',ok))
  origin='http://127.0.0.1:'+server.address().port
  return {server,origin}
}
if (resolve(process.argv[1]||'') === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--backup')) {
    const lib=openLibrary()
    const dest=fileURLToPath(new URL('./backup/studio-'+new Date().toISOString().replaceAll(':','-')+'.sqlite',import.meta.url))
    try {lib.backup(dest);console.log('Saved',dest)} finally {lib.close()}
  } else {
    const {origin}=await start({port:number(process.env.STUDIO_PORT||'4177')})
    const url=origin+'/?generation=1&token=0'
    console.log('BlockShire Character Studio · Local\n'+url+'\nPress Ctrl+C to stop.')
    if (process.argv.includes('--open')) {
      const app=process.platform==='darwin'?'open':process.platform==='win32'?'explorer.exe':'xdg-open'
      const opener=spawn(app,[url],{stdio:'ignore'})
      opener.on('error',()=>console.log('Open the URL above in a browser.'))
      opener.unref()
    }
  }
}
