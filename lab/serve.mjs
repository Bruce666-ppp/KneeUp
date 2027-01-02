import {createServer} from 'node:http'
import {createReadStream} from 'node:fs'
import {stat} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {extname} from 'node:path'
const types={'.srt':'text/plain;charset=utf-8','.md':'text/markdown;charset=utf-8','.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css',
 '.wasm':'application/wasm','.json':'application/json','.csv':'text/csv','.svg':'image/svg+xml','.png':'image/png',
 '.jpg':'image/jpeg','.glb':'model/gltf-binary','.mp4':'video/mp4','.webp':'image/webp','.woff2':'font/woff2','.task':'application/octet-stream'}
export function serve(port=7212){
  return createServer(async(req,res)=>{
    try{
      let path=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
      path=path.replaceAll('//','/')
      if(path.endsWith('/'))path+='index.html'
      if(!['/research/phase-04/Manuscript_EN.md','/research/phase-04/stats.csv'].includes(path)&&!/^\/(lab|vendor|css|js|assets|meniscus)\/|^\/data\/(processed|benchmark)\/|^\/scripts\/synthetic_sensor_benchmark\.mjs$|^\/[\w-]+\.html$/.test(path)||
        /[\\:#?%]|\/\.|\/\//.test(path)||!Object.hasOwn(types,extname(path)))throw Error()
      const file=fileURLToPath(new URL('..'+path,import.meta.url))
      if(!(await stat(file)).isFile())throw Error()
      res.setHeader('Content-Type',types[extname(path)])
      createReadStream(file).on('error',()=>res.destroy()).pipe(res)
    }catch{res.writeHead(404).end()}
  }).listen(port,'127.0.0.1')
}
if(import.meta.main)serve().on('listening',()=>console.log('http://127.0.0.1:7212/lab/'))
