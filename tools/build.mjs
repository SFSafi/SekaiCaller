import {assetStem} from './asset-name.mjs'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const root = new URL('../',import.meta.url)
const file = f => new URL(f,root)
const read = f => fs.readFileSync(file(f),'utf8')
const json = f => JSON.parse(read('source/'+f+'.json'))
const sha = v => createHash('sha256').update(v).digest('hex')
// Read the movie presentation duration, including edit lists, from the M4A header.
function movieDuration(audio){
  function box(data,type){
    for(let i=0;i+8<=data.length;){
      const size=data.readUInt32BE(i)||data.length-i
      const extended=size===1
      const length=extended?Number(data.readBigUInt64BE(i+8)):size
      const header=extended?16:8
      assert(length>=header&&i+length<=data.length,'M4A 容器长度异常')
      if(data.toString('ascii',i+4,i+8)===type)return data.subarray(i+header,i+length)
      i+=length
    }
    throw Error('M4A 缺少 '+type)
  }
  const mvhd=box(box(audio,'moov'),'mvhd')
  assert([0,1].includes(mvhd[0]))
  const ticks=mvhd[0]?Number(mvhd.readBigUInt64BE(24)):mvhd.readUInt32BE(16)
  return ticks/mvhd.readUInt32BE(mvhd[0]?20:12)
}
export function buildContent(){
  const {tracks,mediaBaseUrl,...site} = json('site')
  const catalog = json('catalog')
  const media = (process.env.MEDIA_BASE_URL?.trim() || mediaBaseUrl.trim()).replace(/\/+$/,'')
  if(media){
    const url=new URL(media)
    assert(url.protocol==='https:'&&!url.username&&!url.password&&!url.search&&!url.hash,'使用不含凭证、参数和片段的 HTTPS 媒体根地址')
  }
  const bundleAudio=!media
  const dictionaries = Object.fromEntries(site.locales.map(lang=>[lang,json('locales/'+lang)]))
  assert(dictionaries[site.defaultLocale])
  assert(tracks.some(t=>t.id===site.defaultTrack)&&new Set(tracks.map(t=>t.id)).size===tracks.length)

  assert(Object.values(site.pageSize).every(n=>Number.isInteger(n)&&n>0))
  assert(site.locales.every(k=>/^[a-zA-Z0-9-]+$/.test(k)))

  function references(id,dir){
    const record=json(dir+'references')
    assert.equal(record.songId,id)
    assert(record.lyrics?.trim()&&record.recording?.trim()&&/^\d{4}-\d{2}-\d{2}$/.test(record.date))
    const keys=new Set()
    assert(Array.isArray(record.draft)&&Array.isArray(record.check),id+' 缺少初制或复核来源列表')
    for(const item of [...record.draft,...record.check]){
      assert(item.id?.trim()&&!keys.has(item.id)&&item.url?.trim()&&item.note?.trim(),id+' 来源缺项或 ID 重复')
      keys.add(item.id)
    }
    return keys
  }
  function compile({id,duration},stem){
    const dir='tracks/'+stem+'/'
    const refs=references(id,dir)
    const raw=read('source/'+dir+'blind.json')
    const draft=JSON.parse(raw)
    const review=json(dir+'review')
    assert.equal(sha(raw.replace(/\r\n/g,'\n')),review.draftSha256,id+' 初稿有变更，请重新校对')
    const lines=read('source/'+dir+'lyrics.lrc').split(/\r?\n/).flatMap(line=>{
      const m=/^\[(\d+):(\d+\.\d+)\]\s*(.*)$/.exec(line.trim())
      assert(!line.trim()||m&&+m[2]<60,id+' 无效的歌词时间标签')
      assert(!m||!/^L\d+\s/.test(m[3]),id+' 找句提示不能用作歌词')
      return m&&m[3] ? [{at:Math.round((+m[1]*60+ +m[2])*1000)/1000,text:m[3].trim()}] : []
    })
    assert(lines.length&&lines.every((l,i)=>l.at<duration&&(!i||lines[i-1].at<l.at)))
    const reviewed=structuredClone(draft)
    for(const change of review.changes){
      const matches=reviewed.cues.filter(c=>c.at===change.at&&c.kind===change.kind)
      assert.equal(matches.length,1,'修订未匹配唯一事件')
      assert(change.basis&&Array.isArray(change.refs)&&change.refs.every(k=>refs.has(k)),'无效的修订依据')
      Object.assign(matches[0],change)
    }
    const anchors=new Map(lines.map(l=>[l.at,l.text]))
    function sheet({sections,cues}){
      assert(sections.length&&sections.every((s,i,a)=>s.name?.trim()&&anchors.has(s.at)&&(!i||a[i-1].at<s.at)))
      assert(cues.length,id+' 缺少应援事件')
      const ends={hand:0,voice:0}
      for(const c of cues){
        assert(anchors.has(c.line),'无效的歌词锚点 '+c.line)
        assert(c.at>=0&&c.at<c.end&&c.end<=duration,JSON.stringify(c))
        assert(Object.hasOwn(dictionaries[site.defaultLocale].calls,c.kind)&&c.label?.trim())
        const lane=['sing','reply','alert'].includes(c.kind)?'voice':'hand'
        assert(ends[lane]<=c.at,id+' 同轨重叠或顺序错误 '+c.at)
        ends[lane]=c.end
        if(lane==='hand'){
          assert(Array.isArray(c.hits)&&c.hits.length&&c.hits[0]===c.at,id+' 缺少首拍 '+c.at)
          const count=c.label.match(/ ×(\d+)$/)
          if(count&&c.kind!=='ppph')assert.equal(+count[1],c.hits.length,id+' 动作次数不符 '+c.at)
        }
        if(c.kind==='reply'&&c.hits)assert.equal(c.label.split(' ').length,c.hits.length,id+' 接声分词与落点不符 '+c.at)
        if(c.kind==='sing'){
          const part=c.label.replace(/[!！]$/,'').replace(/ ×\d+$/,'')
          assert(part&&anchors.get(c.line).includes(part),id+' 跟唱未匹配原句 '+c.at)
        }
        assert((c.hits||[]).every((t,i,a)=>t>=c.at&&t<c.end&&(!i||a[i-1]<t)),JSON.stringify(c))
      }
      // Select fields explicitly. Editorial notes, sources and patch reasons stay local.
      return {sections:sections.map(({at,name})=>({at,name})),
        cues:cues.map(({at,kind,label,line,end,hits})=>({at,kind,label,line,end,hits}))}
    }
    return {duration,lines,draft:sheet(draft),reviewed:review.changes.length?sheet(reviewed):undefined}
  }

  // A game ID identifies the song across the catalog, setlists and practice files.
  const stems=new Map()
  for(const song of catalog.songs){
    const {id,gameId,cover}=song
    assert(Number.isSafeInteger(gameId)&&gameId>0,id+' 游戏 ID 无效')
    assert.equal(id,'pjsk-'+gameId,'曲目 ID 应由游戏 ID 生成')
    const stem=assetStem(song)
    assert.equal(cover,'assets/covers/'+stem+'.webp',id+' 封面名称不匹配')
    assert(!stems.has(id),id+' 曲目重复')
    stems.set(id,stem)
  }
  for(const [oldId,id] of Object.entries(site.legacySongIds||{})){
    assert(stems.has(id)&&!stems.has(oldId)&&!catalog.shows.some(s=>s.id===oldId),oldId+' 旧链接映射无效')
  }
  const compiled=new Map()
  for(const t of tracks){
    const stem=stems.get(t.id)
    assert(stem,'曲库缺少 '+t.id)
    assert.equal(t.file,stem+'.m4a',t.id+' 全曲名称不匹配')
    assert(/^[a-f0-9]{64}$/.test(t.sha256)&&t.bytes>0&&Number.isFinite(t.duration)&&t.duration>0)
    const path=file('assets/'+t.file)
    if(fs.existsSync(path)){
      const audio=fs.readFileSync(path)
      assert.equal(audio.length,t.bytes,t.id+' 音频大小有误')
      assert.equal(sha(audio),t.sha256,t.id+' 音频校验失败')
      assert.equal(Math.round(movieDuration(audio)*1000)/1000,t.duration,t.id+' 音轨时长不符')
    }else if(bundleAudio)throw Error('缺少发布所需的全曲 assets/'+t.file)
    compiled.set(t.id,compile(t,stem))
  }
  const out=file('.generated/')
  if(fs.existsSync(out)){
    assert(!fs.lstatSync(file('.generated')).isSymbolicLink()&&fs.existsSync(new URL('data/catalog.json',out)), '未知的 .generated 目录')
    fs.rmSync(out,{recursive:true})
  }
  const write=(name,value)=>fs.writeFileSync(new URL('data/'+name+'.json',out),JSON.stringify(value))
  fs.mkdirSync(new URL('data/',out),{recursive:true})
  write('catalog',{...catalog,site,dictionaries,available:tracks.map(t=>t.id),hitTimeline:json('hit-timeline'),cueSfx:json('cue-sfx')})
  fs.mkdirSync(new URL('assets/covers/',out),{recursive:true})
  const copy=f=>fs.copyFileSync(file(f),new URL(f,out))
  copy('assets/mark.svg')
  for(const s of catalog.songs)copy(s.cover)
  for(const t of tracks){
    const source=bundleAudio?'assets/'+t.file:media+'/'+t.file
    if(bundleAudio)copy(source)
    write(t.id,{...compiled.get(t.id),source})
  }
  console.log('已生成',tracks.length,'份谱，'+site.locales.join(' / '))
}
