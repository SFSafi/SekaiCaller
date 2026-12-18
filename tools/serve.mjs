// Serve only the demo's public files. Keep work material outside this server.
const {createServer}=await import('node:http')
const {createReadStream,statSync}=await import('node:fs')
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',webp:'image/webp',svg:'image/svg+xml',m4a:'audio/mp4'}
const port=Number(process.env.PORT||4173)
const publicPath=/^\/(?:index\.html|(?:app|icons)\.js|site\.css|data\/(?:catalog|pjsk-\d+)\.js|assets\/(?:mark\.svg|pjsk-\d+_[^/\\:%?#\x00-\x1f]+\.m4a|covers\/pjsk-\d+_[^/\\:%?#\x00-\x1f]+\.webp))$/
createServer((req,res)=>{
  if(req.method!=='GET'&&req.method!=='HEAD')return res.writeHead(405).end()
  let path
  try{path=decodeURIComponent(req.url.split('?')[0])}catch{return res.writeHead(400).end()}
  if(path==='/')path='/index.html'
  if(!publicPath.test(path))return res.writeHead(404).end()
  const file=new URL('..'+path,import.meta.url)
  const size=statSync(file,{throwIfNoEntry:false})?.size
  if(!size)return res.writeHead(404).end()
  const headers={'Content-Type':types[path.split('.').pop()],'Accept-Ranges':'bytes','Cache-Control':'no-cache'}
  let start=0,end=size-1
  const range=req.headers.range?.match(/^bytes=(\d*)-(\d*)$/)
  if(range){
    if(range[1]){
      start=Number(range[1])
      if(range[2])end=Math.min(end,Number(range[2]))
    }else start=Math.max(0,size-Number(range[2]))
    if(start>end)return res.writeHead(416,{'Content-Range':'bytes */'+size}).end()
    headers['Content-Range']=`bytes ${start}-${end}/${size}`
  }
  res.writeHead(range?206:200,{...headers,'Content-Length':end-start+1})
  if(req.method==='HEAD')return res.end()
  const stream=createReadStream(file,{start,end})
  res.once('close',()=>stream.destroy())
  stream.on('error',()=>res.destroy()).pipe(res)
}).listen(port,'127.0.0.1',()=>console.log(`SekaiCaller  http://127.0.0.1:${port}`))
