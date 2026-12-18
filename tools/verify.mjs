const assert=(await import('node:assert/strict')).default
const {readFileSync,existsSync,readdirSync}=await import('node:fs')
const {createHash}=await import('node:crypto')
const local=f=>new URL('../'+f,import.meta.url)
const read=f=>readFileSync(local(f),'utf8')
const config=JSON.parse(read('source/site.json'))
const media=(process.env.MEDIA_BASE_URL?.trim()||config.mediaBaseUrl.trim()).replace(/\/+$/,'')
globalThis.window={PJSK_TRACKS:{}}
await import('../data/catalog.js')
const {shows,songs,site,dictionaries,available}=window.PJSK_CATALOG
assert.deepEqual(available,config.tracks.map(t=>t.id))
assert(!('rehearsals' in window.PJSK_CATALOG))
assert.equal(read('data/catalog.js'),read('dist/data/catalog.js'),'两种构建必须使用相同曲库')
assert.deepEqual(readdirSync(local('data/')).filter(f=>f.endsWith('.js')).sort(),['catalog.js',...available.map(id=>id+'.js')].sort())
const songsById=new Map(songs.map(x=>[x.id,x]))
assert.equal(songsById.size,songs.length)
assert.equal(new Set(shows.map(x=>x.id)).size,shows.length)
const base=dictionaries[site.defaultLocale]
for(const d of Object.values(dictionaries)){
  for(const k of Object.keys(base))assert(d[k],k+' 缺少界面词条')
  assert.deepEqual(Object.keys(d.calls).sort(),Object.keys(base.calls).sort())
  assert.equal(typeof d.sectionTitle,'string')
  assert.equal(typeof d.sections,'object')
  for(const pair of Object.values(d.calls))assert(pair.length===2&&pair.every(Boolean))
}
for(const s of songs){
  assert(s.title&&s.artist&&s.units.length&&Array.isArray(s.aliases))
  assert(s.units.every(k=>site.teams[k]))
  assert(/^[a-z0-9-]+$/.test(s.id))
  const img=readFileSync(local('dist/'+s.cover))
  assert.equal(img.toString('ascii',8,12),'WEBP')
}
for(const s of shows){
  assert(/^[a-z0-9-]+$/.test(s.id)&&site.series[s.series]&&s.entries.length)
  assert(/^https:\/\//.test(s.source)&&base[s.city]&&base[s.slot],s.id)
  assert(Number.isInteger(s.edition)||/^\d{4}$/.test(s.edition),s.id)
  if(s.unit)assert(site.teams[s.unit])
  s.entries.forEach((e,i)=>{
    assert.equal(e.no,i+1)
    assert.equal(typeof e.encore,'boolean')
    if('songId' in e)assert(songsById.has(e.songId)&&!('title' in e),s.id+' #'+e.no)
    else assert(typeof e.title==='string'&&e.title.trim(),s.id+' #'+e.no)
    if(i&&s.entries[i-1].encore)assert(e.encore)
  })
}
const files=['app.js','icons.js','index.html','site.css','assets/mark.svg','data/catalog.js',...songs.map(s=>s.cover)]
for(const id of available){
  assert(songsById.has(id))
  const f='data/'+id+'.js'
  files.push(f)
  await import('../'+f)
  const {draft,reviewed,lines,duration,source}=window.PJSK_TRACKS[id]
  if(source?.startsWith('assets/'))assert.equal(readFileSync(local(source)).toString('ascii',4,8),'ftyp')
  for(const sheet of [draft,reviewed].filter(Boolean)){
    for(const locale of site.locales.filter(k=>k!==site.defaultLocale)){
      for(const s of sheet.sections)assert(dictionaries[locale].sections[s.name],id+' 缺少段落翻译 '+s.name)
    }
    for(const spoken of [true,false]){
      const cues=sheet.cues.filter(c=>spoken===['sing','reply','alert'].includes(c.kind))
      cues.sort((a,b)=>a.at-b.at)
      for(const [i,c] of cues.entries()){
        assert(lines.some(l=>l.at===c.line))
        if(i)assert(cues[i-1].end<=c.at,'同轨重叠 '+c.at)
        assert(c.end<=duration)
        if(!spoken)assert(c.hits?.length)
      }
    }
  }
  if(id==='im-mine'){
    assert.deepEqual([lines.length,draft.sections.length,draft.cues.length,reviewed.cues.length],[84,17,72,72])
    assert.equal(draft.cues.filter((c,i)=>JSON.stringify(c)!==JSON.stringify(reviewed.cues[i])).length,5)
    const refs=shows.flatMap(s=>s.entries.filter(e=>e.songId===id).map(e=>[s.id,e.no]))
    for(const [show,n] of [['cl3-tokyo-day',23],['cl3-tokyo-night',23],['cl4-tokyo-day',1],['cl4-tokyo-night',1]]){
      assert(refs.some(([k,i])=>k===show&&i===n))
    }
  }
  for(const prefix of ['','dist/'])assert(!/"(?:basis|refs|notes|evidence|draftSha256)"|iOFCa8N7eZY/.test(read(prefix+f)))
  await import('../dist/'+f)
  const deployed=window.PJSK_TRACKS[id].source
  const recording=config.tracks.find(t=>t.id===id)
  if(media){
    assert.equal(deployed,media+'/'+recording.file)
  }else{
    assert.equal(deployed,'assets/'+recording.file,id+' 发布版必须使用相对音频地址')
    const bytes=readFileSync(local('dist/'+deployed))
    assert.equal(bytes.length,recording.bytes,id+' 发布音频大小有误')
    assert.equal(createHash('sha256').update(bytes).digest('hex'),recording.sha256,id+' 发布音频校验失败')
    files.push(deployed)
  }
}
const deployedFiles=readdirSync(local('dist/'),{recursive:true,withFileTypes:true})
assert(!deployedFiles.some(f=>f.isSymbolicLink()))
for(const f of files)assert(existsSync(local('dist/'+f)))
assert.equal(deployedFiles.filter(f=>f.isFile()).length,new Set(files).size)
for(const name of ['app.js','icons.js','data/catalog.js','index.html']){
  assert(!/iOFCa8N7eZY|references\.json|source\/tracks\//.test(read('dist/'+name)))
}
// Historical worksheets are kept for research only. They never grant practice access.
const candidates=new Set()
let timed=0, prompts=0
for(const {id,title} of songs){
  const dir='source/archive/'+id+'/'
  const hasLrc=existsSync(local(dir+'candidate.lrc'))
  if(!existsSync(local(dir+'candidate.md'))){
    assert(!hasLrc,id+' 有提示但缺少候选谱')
    continue
  }
  candidates.add(id)
  const md=read(dir+'candidate.md')
  assert(md.startsWith('# '+title+' '),id+' 候选谱曲名不符')
  const rows=md.split(/\r?\n/).filter(line=>/^\| (?:\d+:|S\d+)/.test(line))
  assert(rows.length,id+' 缺少分段提示')
  if(!hasLrc){
    assert(!md.includes('candidate.lrc')&&rows.every((row,i)=>row.startsWith('| S'+String(i+1).padStart(2,'0')+' |')),id+' 分段谱序号错误或缺少时间文件')
    continue
  }
  timed++
  // Older sheets keep a separate section table before the detailed prompts.
  const table=md.split('## 逐句提示').at(-1)
  const expected=[]
  let prevTime=-1,prevLine=-1
  for(const row of table.split(/\r?\n/).filter(l=>/^\| \d+:/.test(l))){
    const cells=row.slice(1,-1).split('|').map(c=>c.trim())
    const [stamp,line]=cells
    const [hand,voice]=cells.slice(-2).filter(c=>c!=='—')
    assert([4,5].includes(cells.length)&&hand&&/^\d{2}:[0-5]\d\.\d\d$/.test(stamp)&&/^L\d{2,}$/.test(line),id+' '+row)
    const time=Number(stamp.replace(/\D/g,''))
    const n=Number(line.slice(1))
    assert(time>prevTime&&n>prevLine,id+' 时间或行号未递增 '+line)
    if(!expected.length)assert(time===0&&n===0,id+' 缺少曲首')
    prevTime=time
    prevLine=n
    expected.push('['+stamp+']'+line+' '+[hand,voice].filter(Boolean).join('　'))
  }
  const lrc=read(dir+'candidate.lrc').split(/\r?\n/).filter(l=>l&&!/^\[(ti|by):/.test(l))
  assert(expected.length&&lrc.length,id+' 缺少逐句提示')
  assert.deepEqual(lrc,expected,id+' 提示与工单不同步')
  prompts+=lrc.length
}
console.log('历史工单（不入站）',timed,'份带时间',prompts,'条提示',candidates.size-timed,'份分段记录')
console.log('校验通过',songs.length,'首',shows.length,'场',shows.reduce((n,s)=>n+s.entries.length,0),'条节目',available.length,'份谱')
