'use strict'
const $ = (sel, parent=document) => parent.querySelector(sel)
const $$ = (sel, parent=document) => Array.from(parent.querySelectorAll(sel))
const esc = s => String(s ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const time = t => [Math.floor(t/60), Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':')
const normalize = s => String(s).normalize('NFKC').toLowerCase().replace(/[\u30a1-\u30f6]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).replace(/[\s\p{P}\p{S}]/gu,'')
const key = s => normalize(s)||s.trim().normalize('NFKC').toLowerCase()
const audio=$('#audio'), app=$('#app'), modal=$('#modal')

const {songs,shows,site,dictionaries,available}=window.PJSK_CATALOG
const songsById=new Map(songs.map(s=>[s.id,s]))
const loadPref=(k,d)=>{try{return localStorage.getItem('pjsk.'+k)??d}catch{return d}}
function pref(k,v){try{localStorage.setItem('pjsk.'+k,v)}catch{}}
const preferred=loadPref('locale',site.defaultLocale)
const locale=site.locales.includes(preferred)?preferred:site.defaultLocale
const L={...dictionaries[site.defaultLocale],...dictionaries[locale]}
const format=(k,n)=>L[k].replace('{n}',()=>n)
const calls=L.calls
const teams={},short={}
for(const [k,[a,b]] of Object.entries(site.teams)){
  teams[k]=k==='other'?L.other:a
  short[k]=k==='other'?L.other:b
}
document.documentElement.lang=locale
const readyFor=s=>available.includes(s.id)
const songPath=(s,origin='')=>'#song'+(s.id===site.defaultTrack?'':'/'+s.id)+origin
const ordinal=n=>n+([11,12,13].includes(n%100)?'th':['th','st','nd','rd'][n%10]||'th')
const seriesId=s=>s.series+'-'+s.edition
const fmtEdition=s=>site.series[s.series]+' '+ordinal(s.edition)
const fmtShow=s=>fmtEdition(s)+' · '+s.name
const showInfo=s=>[L[s.city]||s.city,s.date,L[s.slot]||s.slot].join(' · ')
for(const s of songs){
  s.appearances=shows.flatMap(show=>show.entries.filter(e=>e.songId===s.id).map(e=>({show,e})))
  s.editions=[...new Map(s.appearances.map(a=>[seriesId(a.show),a])).values()]
  s.keys=[s.title,...s.aliases,s.artist,...s.units.flatMap(u=>[teams[u],short[u]])].map(key)
}
const opt=(value,label,current)=>`<option value="${esc(value)}" ${String(value)===String(current)?'selected':''}>${esc(label)}</option>`
const btn=(action,ic,label,cl='',extra='')=>`<button type="button" data-do="${action}" class="icon ${cl}" title="${esc(label)}" aria-label="${esc(label)}" ${extra}>${icon(ic)}</button>`
const unitList=s=>s.units.map(u=>`<span class="unit ${u}" title="${esc(teams[u])}"><i></i><span>${esc(teams[u])}</span><b>${esc(short[u])}</b></span>`).join('')
const cover=(s,cl='')=>`<img class="cover ${cl}" src="${esc(s.cover)}" alt="" loading="${s===song?'eager':'lazy'}">`
const songTitle=s=>`<button class="track-title" data-title="${s.id}">${cover(s)}<span lang="ja">${esc(s.title)}</span></button>`
const readiness=(s,origin='')=>readyFor(s)?`<a class="ready" href="${songPath(s,origin)}">${icon('book',16)}<span>${L.practice}</span></a>`:`<span class="pending">${L.pending}</span>`
let dark=loadPref('dark','0')==='1', route='', flashId
let textSize=Number(loadPref('size','19')), offset=Number(loadPref('offset','0')), showCalls=true
let edition='',showFilter='',catalog={q:'',unit:'',live:'',ready:false,sort:'default',asc:true,page:1,view:loadPref('view','list')==='grid'?'grid':'list'}
let prevCatalogY=0,prevShowsY=0,fromShow=null
let song=songsById.get(site.defaultTrack),track,lines,activeSheet
const navigate=dest=>{if(location.hash!==dest) location.hash=dest; else render()}
function toast(msg){
  const el=$('#toast');el.textContent=msg;el.classList.add('visible')
  clearTimeout(flashId);flashId=setTimeout(()=>el.classList.remove('visible'),2000)
}
function header(){
  document.documentElement.classList.toggle('dark',dark)
  $('#header').innerHTML=`<div class="bar">
  <a class="logo" href="#song" aria-label="${esc(site.name)}"><img src="assets/mark.svg" alt="">PJSK<span>CALL</span></a>
  <nav>${[['catalog','catalog'],['live','live'],['song','book'],['guide','guide']].map(([k,i])=>`<a href="${k==='song'?songPath(song):'#'+k}" ${route===k?'aria-current="page"':''}>${icon(i,18)}${L[k]}</a>`).join('')}</nav>
  <div class="tools"><label class="language" title="${L.locale}">${icon('globe')}<select id="locale" aria-label="${L.locale}">${site.locales.map(v=>opt(v,dictionaries[v].language,locale)).join('')}</select></label>
  ${btn('mode',dark?'sun':'moon',dark?L.light:L.dark)}</div></div>`
  $('#locale').onchange=e=>{pref('locale',e.target.value);location.reload()}
}
function popup(title,html){
  modal.innerHTML=`<div class="modalhead"><h2>${esc(title)}</h2>${btn('close','x',L.close)}</div><div class="modalbody">${html}</div>`
  if(!modal.open)modal.showModal()
}
modal.addEventListener('click',e=>{if(e.target===modal)modal.close()})
function details(s){
  popup(s.title,`<div class="details">${cover(s)}<div>${unitList(s)}<p>${esc(s.artist)}</p>${readyFor(s)?`<a href="${songPath(s)}" class="ready" data-do="close">${L.start}</a>`:`<span class="pending">${L.notReady}</span>`}</div></div>
  ${s.aliases.length?`<p class="aliases">${esc(s.aliases.join(' · '))}</p>`:''}<h3>${L.appearances}</h3>${s.appearances.map(({show,e})=>`<a class="appearance" href="#live/${show.id}/${e.no}" data-do="close"><span>${esc(fmtShow(show))}<small>${esc(showInfo(show))}</small></span><b>#${String(e.no).padStart(2,'0')}</b>${icon('next',16)}</a>`).join('')}`)
}
function searchable(s,q){
  const ks=q.trim().split(/\s+/).filter(Boolean).map(key)
  if(!ks.length)return 0
  if(s.keys.includes(key(q)))return 0
  return ks.every(k=>s.keys.some(t=>t.includes(k)))?(s.keys.some(t=>t.startsWith(ks[0]))?1:2):99
}
const searchBox=(id,v,ph)=>`<label class="query">${icon('search',18)}<input type="search" id="${id}" placeholder="${esc(ph)}" aria-label="${esc(ph)}" value="${esc(v)}" autocomplete="off"></label>`
const headings=[['title',L.title],['unit',L.unit],['artist',L.artist],['live',L.edition],['ready',L.song]]
function tile(s){
  return `<button class="tile" data-title="${s.id}" title="${esc(s.title)}">
    <span class="jacket">${cover(s)}${readyFor(s)?`<span class="badge" aria-label="${L.practice}">${icon('book',17)}</span>`:''}</span>
    <strong lang="ja">${esc(s.title)}</strong><span class="byline">${unitList(s)}<span>${esc(s.artist)}</span></span></button>`
}
function drawCatalog(){
  const {q,unit,live,ready,sort,asc,view}=catalog
  const matches=songs.map(s=>({s,r:searchable(s,q)})).filter(({s,r})=>r<99&&(!unit||s.units.includes(unit))&&(!live||s.editions.some(a=>seriesId(a.show)===live))&&(!ready||readyFor(s)))
  function compare(a,b){
    if(sort==='live') return a.editions.length-b.editions.length
    if(sort==='ready')return Number(readyFor(a))-Number(readyFor(b))
    if(sort==='unit')return a.units.join().localeCompare(b.units.join())
    if(sort==='default')return Number(readyFor(b))-Number(readyFor(a))||b.editions.length-a.editions.length
    return String(a[sort]).localeCompare(String(b[sort]),'ja')
  }
  matches.sort((a,b)=>(sort==='default'?a.r-b.r:0)||compare(a.s,b.s)*(asc?1:-1)||a.s.title.localeCompare(b.s.title,'ja'))
  const pageSize=site.pageSize[view],n=matches.length,pages=Math.max(1,Math.ceil(n/pageSize))
  const p=catalog.page=Math.min(catalog.page,pages)
  const slice=matches.slice((p-1)*pageSize,p*pageSize)
  $('#count').textContent=format('count',n)
  for(const el of $$('[data-view]'))el.setAttribute('aria-pressed',el.dataset.view===view)
  $('#gridSort').hidden=view!=='grid'
  $('#gridSort select').value=sort
  const direction=$('[data-do="reverse"]')
  direction.innerHTML=icon(asc?'up':'down',16)
  direction.disabled=sort==='default'
  const result=$('#results')
  result.className=view==='grid'?'tiles':'paper'
  const table=()=>`<table><thead><tr>${headings.map(([k,n])=>`<th class="c-${k}" aria-sort="${sort===k?asc?'ascending':'descending':'none'}"><button data-sort="${k}">${n}${icon(sort===k?asc?'up':'down':'sort',13)}</button></th>`).join('')}</tr></thead><tbody>`+
    slice.map(({s})=>`<tr><td class="c-title">${songTitle(s)}</td><td class="c-unit">${unitList(s)}</td><td class="c-artist">${esc(s.artist)}</td><td class="c-live">${s.editions.map(({show,e})=>`<a title="${esc(fmtShow(show))}" href="#live/${show.id}/${e.no}">${Object.keys(site.series).length>1?esc(site.series[show.series])+' ':''}${ordinal(show.edition)}</a>`).join(' ')}</td><td class="c-ready">${readiness(s)}</td></tr>`).join('')+'</tbody></table>'
  result.innerHTML=(view==='grid'?`<div class="albumGrid">${slice.map(({s})=>tile(s)).join('')}</div>`:table())+
    (n?pages>1?`<div class="pager">${btn('prevPage','back',L.prevPage,'',p===1?'disabled':'')}<span>${p} / ${pages}</span>${btn('nextPage','next',L.nextPage,'',p===pages?'disabled':'')}</div>`:'':`<div class="empty">${L.empty}　<button data-do="reset">${L.clear}</button></div>`)
}
function sortBy(k){
  catalog.asc=catalog.sort===k?!catalog.asc:!['live','ready'].includes(k)
  catalog.sort=k;catalog.page=1;drawCatalog()
}
function catalogView(){
  const editions=new Map(shows.map(s=>[seriesId(s),fmtEdition(s)]))
  app.innerHTML=`<section class="listing"><div class="list-title"><h1>${L.catalog}</h1><span id="count"></span>
  <div id="gridSort"><select aria-label="${L.sort}">${[['default',L.standard],...headings].map(([k,v])=>opt(k,v,catalog.sort)).join('')}</select>${btn('reverse','sort',L.direction)}</div>
  <div class="viewPicker">${['list','grid'].map(k=>btn('view',k==='list'?'catalog':'grid',L[k],'',`data-view="${k}"`)).join('')}</div></div>
  <div class="filters">${searchBox('q',catalog.q,L.query)}
  <select id="unit" aria-label="${L.unit}"><option value="">${L.allUnits}</option>${Object.keys(teams).filter(u=>songs.some(s=>s.units.includes(u))).map(k=>opt(k,teams[k],catalog.unit)).join('')}</select>
  <select id="live" aria-label="${L.edition}"><option value="">${L.allShows}</option>${Array.from(editions,([k,v])=>opt(k,v,catalog.live)).join('')}</select>
  <label class="check"><input type="checkbox" id="ready" ${catalog.ready?'checked':''}>${L.ready}</label><button data-do="reset" class="link">${L.reset}</button></div>
  <div id="results"></div></section>`
  for(const k of ['q','unit','live','ready'])$('#'+k).oninput=e=>{catalog[k]=k==='ready'?e.target.checked:e.target.value;catalog.page=1;drawCatalog()}
  $('#gridSort select').onchange=e=>sortBy(e.target.value)
  drawCatalog();window.scrollTo(0,prevCatalogY)
}

function liveRows(show){
  let encore=false
  $('#program').innerHTML=show.entries.map(e=>{
    const s=songsById.get(e.songId)
    if(!s||searchable(s,showFilter)===99)return ''
    const header=e.encore&&!encore;encore||=e.encore
    return (header?`<div class="encore">${L.encore}</div>`:'')+`<div class="programRow" id="track-${e.no}"><span class="number">${String(e.no).padStart(2,'0')}</span>${songTitle(s)}<div class="programTeam">${unitList(s)}</div>${readiness(s,'/'+show.id+'/'+e.no)}</div>`
  }).join('')||`<div class="empty">${L.noRows}</div>`
}
function liveIndex(){
  const sorted=shows.slice().sort((a,b)=>b.date.localeCompare(a.date))
  const groups=new Map()
  for(const s of sorted){
    const key=[seriesId(s),s.city,s.date].join('/')
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(s)
  }
  const card=([s,...others])=>{
    const covers=s.entries.slice(0,5).map(e=>cover(songsById.get(e.songId))).join('')
    return `<article class="ticket paper" data-edition="${s.edition}">
      <div class="stamp">${ordinal(s.edition)}</div>
      <div class="showTitle"><h2>${esc(s.name)}</h2><small>${esc(L[s.city]||s.city)}　<time>${s.date}</time></small></div>
      <div class="lineup" aria-hidden="true">${covers}</div>
      <div class="slots">${[s,...others].map(sh=>`<a href="#live/${sh.id}" aria-label="${esc(fmtShow(sh)+' '+showInfo(sh))}">${icon(sh.slot==='night'?'moon':sh.slot==='day'?'sun':'live',16)}<b>${esc(L[sh.slot]||sh.slot)}</b><small>${format('count',sh.entries.length)}</small>${icon('next',16)}</a>`).join('')}</div>
    </article>`
  }
  app.innerHTML=`<section class="listing liveIndex"><div class="list-title"><h1>${L.live}</h1><span>${format('showCount',shows.length)}</span></div>
    ${Object.entries(site.series).map(([k,name])=>{
      const group=Array.from(groups.values()).filter(([s])=>s.series===k)
      return group.length?`<h2 class="series">${icon('live',19)}${esc(name)}</h2>${group.map(card).join('')}`:''
    }).join('')}</section>`
  window.scrollTo(0,prevShowsY)
}
function liveView(id,no){
  const show=shows.find(s=>s.id===id)
  edition=show?.id||''
  if(!show)return liveIndex()
  showFilter=''
  document.title=fmtShow(show)+' · '+(L[show.slot]||show.slot)+' · '+site.name
  app.innerHTML=`<section class="listing showPage">
    <a class="backLink" href="#live">${icon('back',18)}${L.shows}</a>
    <div class="paper"><div class="programHead"><div><h1>${esc(fmtShow(show))}</h1><small>${esc(showInfo(show))} · ${format('count',show.entries.length)}　<a class="link" href="${esc(show.source)}" target="_blank" rel="noopener">${L.source} ${icon('external',13)}</a></small></div>
    ${searchBox('showQ',showFilter,L.showQuery)}</div><div id="program"></div></div></section>`
  liveRows(show)
  $('#showQ').oninput=e=>{showFilter=e.target.value;liveRows(show)}
  const target=no&&$('#track-'+Number(no))
  if(target){target.classList.add('focused');target.scrollIntoView({block:'center'})}
  else window.scrollTo(0,0)
}

let demoTimer
const patterns={hit:'..x...x.',jump:'..↑...↑.',clap:'x..xx...',ppph:'x...xx↑.'}
function guideView(){
  const steps=['1','&','2','&','3','&','4','&']
  const lesson=(k)=>`<article><div class="cue ${k}">${icon(k,17)}${calls[k][0]}</div><p>${calls[k][1]}</p></article>`
  app.innerHTML=`<section class="listing guide">
    <div class="list-title"><h1>${L.guide}</h1></div>
    <div class="lessons"><div class="paper training">
      <div class="lessonTitle"><h2>${L.counting}</h2><small>${L.example}</small><button id="countIn" data-do="countIn" aria-pressed="false">${icon('play',14)}${L.startDemo}</button></div>
      <div class="rhythm"><b>90 BPM</b>${steps.map(v=>`<b>${esc(v)}</b>`).join('')}
      ${Object.entries(patterns).map(([k,seq])=>`<span class="cue ${k}">${icon(k,16)}${calls[k][0]}</span>${Array.from(seq,c=>`<i class="${c==='.'?'rest':k}">${c==='↑'?c:''}</i>`).join('')}`).join('')}</div>
      <p class="muted">${L.guideNote}</p>
    </div><div class="paper reading"><h2>${L.reading}</h2>
    ${[['timesShort','times','repeat'],['railShort','rail','waves'],['notesShort','voices','sing']].map(([a,b,i])=>`<div>${icon(i,19)}<div><b>${L[a]}</b><p>${L[b]}</p></div></div>`).join('')}</div></div>
    <h2 class="subTitle">${L.actions}</h2><div class="paper glossary">${Object.keys(calls).map(lesson).join('')}</div>
    <h2 class="subTitle">${L.rules}</h2><ul class="rules">${[L.etiquette1,L.etiquette2,L.etiquette3].map(v=>`<li>${v}</li>`).join('')}</ul>
  </section>`
  window.scrollTo(0,0)
}
function countIn(){
  const btn=$('#countIn'),start=btn.getAttribute('aria-pressed')!=='true'
  clearInterval(demoTimer)
  btn.setAttribute('aria-pressed',start)
  btn.innerHTML=icon(start?'pause':'play',14)+(start?L.stopDemo:L.startDemo)
  const grid=$$('.rhythm>*')
  const draw=n=>grid.forEach((el,i)=>el.classList.toggle('now',i%9===n))
  if(!start)return draw(-1)
  const began=performance.now()
  let previous=0
  const step=()=>{
    const beat=Math.floor((performance.now()-began)*180/60000)%8+1
    if(previous!==beat)draw(beat)
    previous=beat
  }
  step();demoTimer=setInterval(step,32)
}

let section=-1, current=-1, follow=true
let loop=null, raf=0, seeking=false, rows=[], sectionBtns=[], markers=[], lastTick=-1
const sectionLabel=s=>L.sections[s.name]||s.name
const getIndex=(items,t)=>Math.max(0,items.findLastIndex(it=>it.at<=t))
const duration=()=>Number.isFinite(audio.duration)?audio.duration:track.duration
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))
const pos=()=>audio.currentTime+offset/1000
const scrollSmooth=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'
let pendingSeek=null
function seek(t,auto=true){
  t=clamp(t,0,duration())
  if(auto)setFollow(true)
  if(audio.readyState>=1) audio.currentTime=t
  else pendingSeek=t
  update(t+offset/1000,true)
}
function gotoSection(i){
  const target=clamp(i,0,activeSheet.sections.length-1)
  if(loop!==null)loop=target
  seek(target===0?0:activeSheet.sections[target].at)
}
function setFollow(value){
  follow=value
  $('#return')?.classList.toggle('gone',value)
}
function center(row,smooth=true){
  const box=$('#lyrics')
  if(!box||!row)return
  const y=row.offsetTop-box.clientHeight*.34+row.clientHeight/2
  box.scrollTo({top:Math.max(0,y),behavior:smooth?scrollSmooth():'instant'})
}
function positionNav(i,instant){
  const parent=$('#sections'),el=sectionBtns[i]
  if(!el)return
  if(parent.scrollWidth>parent.clientWidth+3){
    parent.scrollTo({left:el.offsetLeft-parent.clientWidth/2+el.offsetWidth/2,behavior:instant?'instant':scrollSmooth()})
  }else if(el.offsetTop<parent.scrollTop||el.offsetTop+el.offsetHeight>parent.scrollTop+parent.clientHeight){
    parent.scrollTo({top:el.offsetTop-parent.clientHeight*.4,behavior:instant?'instant':scrollSmooth()})
  }
}
function update(v=pos(),force=false){
  if(route!=='song'||!rows.length)return
  const i=getIndex(lines,v),s=getIndex(activeSheet.sections,v)
  if(i!==current||force){
    rows[current]?.classList.remove('current')
    current=i;rows[i].classList.add('current')
    if(follow)center(rows[i],!force)
  }
  if(s!==section||force){
    sectionBtns[section]?.classList.remove('selected')
    section=s;sectionBtns[s].classList.add('selected')
    positionNav(s,force)
    $('#sectionName').textContent=sectionLabel(activeSheet.sections[s])
  }
  const t=pendingSeek??audio.currentTime
  if(!seeking){
    const bar=$('#progress')
    bar.value=t;bar.style.setProperty('--pos',100*t/duration()+'%')
    if(lastTick!==Math.floor(t)||force){$('#now').textContent=time(t);lastTick=Math.floor(t)}
  }
  const beat=$('#beat')
  const running=showCalls&&(!audio.paused||audio.currentTime>0)
  const hand=running&&markers.find(({c})=>!['sing','reply','alert'].includes(c.kind)&&v>=c.at-.45&&v<c.end)
  const n=hand?hand.c.hits.filter(h=>h<=v).length:0
  const beatKey=hand?hand.c.at+'-'+n:''
  if(beat.dataset.key!==beatKey){
    beat.dataset.key=beatKey
    beat.innerHTML=hand?icon(hand.c.kind,16)+' '+calls[hand.c.kind][0]+' <b>'+n+'/'+hand.c.hits.length+'</b>':''
  }
  if(!showCalls)return
  for(const {el,c} of markers){
    const active=v>=c.at&&v<c.end
    let state=active?'on':(v>=c.at-.89&&v<c.at?'soon':'')
    if(active&&c.hits?.some(h=>h<=v&&v<h+.12))state='beat'
    if(el.dataset.state!==state)el.dataset.state=state
    if(c.hits&&c.kind==='reply'){
      const syllable=active?c.hits.findLastIndex(h=>h<=v):-1
      if(el.dataset.syllable!==String(syllable)){
        el.dataset.syllable=syllable
        $$('em',el).forEach((word,j)=>word.classList.toggle('saying',j===syllable))
      }
    }
  }
}
function animate(){
  if(route!=='song'||audio.paused)return
  if(loop!==null&&!seeking&&!audio.seeking){
    const b=activeSheet.sections[loop+1]?.at??duration()
    if(audio.currentTime>=b-.015)gotoSection(loop)
  }
  update();raf=requestAnimationFrame(animate)
}
function playState(){
  const el=$('#toggle');if(!el)return
  const label=audio.paused?L.play:L.pause
  el.title=label;el.setAttribute('aria-label',label)
  el.innerHTML=icon(audio.paused?'play':'pause',21)
  $('.songView')?.classList.toggle('playing',!audio.paused)
}
function initAudio(){
  if(!audio.hasAttribute('src')&&track.source)audio.src=track.source
  $('#fileHint').hidden=!!audio.hasAttribute('src')&&!audio.error
  $('#total').textContent=time(Math.round(duration()))
  $('#progress').max=duration()
  playState()
}
audio.onloadedmetadata=()=>{
  if(pendingSeek!==null){audio.currentTime=pendingSeek;pendingSeek=null}
  if($('#toggle')){initAudio();update(pos(),true)}
}
audio.onplay=()=>{playState();cancelAnimationFrame(raf);animate()}
audio.onpause=()=>{playState();cancelAnimationFrame(raf);update()}
audio.onseeked=()=>update()
audio.onended=()=>{if(loop!==null&&route==='song'){gotoSection(loop);startPlay()}}
audio.onerror=()=>{if($('#fileHint'))$('#fileHint').hidden=false;playState()}
async function startPlay(){
  if(!audio.hasAttribute("src"))return actions.file()
  try{await audio.play()}catch(err){if(err.name!=='AbortError')toast(L.failed)}
}
function toggleLoop(){
  loop=loop===null?section:null
  $('#loop').setAttribute('aria-pressed',loop!==null)
  toast(loop===null?L.loopOff:L.loop+" · "+sectionLabel(activeSheet.sections[loop]))
}

const volumeRange=id=>`<input type="range" id="${id}" min="0" max="100" step="1" value="${Math.round(audio.volume*100)}" aria-label="${L.volume}">`
function syncVolume(){
  const silent=audio.muted||!audio.volume
  for(const button of $$('#mute,#volumeButton')){
    button.innerHTML=icon(silent?'mute':'sound')
    if(button.id==='mute'){
      button.title=silent?L.unmute:L.mute
      button.setAttribute('aria-label',button.title)
    }
  }
  for(const range of $$('#volume,#volumeSettings')){
    range.value=Math.round(audio.volume*100)
    range.setAttribute('aria-valuetext',range.value+'%')
    range.style.setProperty('--pos',range.value+'%')
    range.title=range.value+'%'
  }
  for(const label of $$('[data-level]'))label.textContent=Math.round(audio.volume*100)+'%'
}
function changeVolume(e){
  audio.volume=+e.target.value/100
  audio.muted=false
  pref('volume',audio.volume)
  syncVolume()
}
function toggleMute(){
  if(!audio.volume){audio.volume=Number(loadPref('lastVolume','.65'))||.65;audio.muted=false;pref('volume',audio.volume)}
  else audio.muted=!audio.muted
  syncVolume()
}
function volumePanel(open){
  $('#volumeButton')?.setAttribute('aria-expanded',open)
  $('.volumeBox')?.classList.toggle('open',open)
}
function transport(){
  return `<footer class="dock"><div class="player">
  <div class="transport">${btn('prev','prev',L.prev)}${btn('toggle','play',L.play,'play','id="toggle"')}${btn('next','skip',L.next)}</div>
  <time id="now">00:00</time><div class="seek"><input type="range" id="progress" min="0" max="${duration()}" step=".01" value="0" aria-label="${L.position}"><div class="ticks">${activeSheet.sections.slice(1).map(s=>`<i style="left:${100*s.at/duration()}%"></i>`).join('')}</div></div><time id="total">${time(Math.round(duration()))}</time>
  <div class="extras"><select id="rate" aria-label="${L.rate}">${[.5,.75,1,1.25,1.5].map(v=>opt(v,v+'×',audio.playbackRate)).join('')}</select>
  ${btn('loop','repeat',L.repeat,'','id="loop" aria-pressed="'+(loop!==null)+'"')}
  <div class="volumeBox">${btn('volumePanel','sound',L.volume,'','id="volumeButton" aria-expanded="false" aria-controls="volumePanel"')}
  <div id="volumePanel">${btn('mute','sound',L.mute,'','id="mute"')}${volumeRange('volume')}<output data-level></output></div></div>
  ${btn('settings','sliders',L.settings)}</div></div></footer>`
}
const vocal=c=>['reply','sing','alert'].includes(c.kind)
function cueName(c){
  if(vocal(c))return c.label
  const count=c.label.match(/ ×\d+$/)?.[0]||''
  return (c.kind==='clap'?'Clap':calls[c.kind][0])+count
}
function marker(c,i){
  const [name]=calls[c.kind]
  const label=vocal(c)?name:cueName(c)
  return `<button data-cue="${i}" title="${esc(time(c.at)+' · '+cueName(c))}" class="cue ${c.kind}">${icon(c.kind,16)}${esc(label)}${vocal(c)&&c.kind!=='sing'?`<strong lang="ja">${c.hits?c.label.split(' ').map(x=>'<em>'+esc(x)+'</em>').join(' '):esc(c.label)}</strong>`:''}</button>`
}
// A brief release into the next lyric does not add another beat there.
function actionSpans(cues){
  const spans=lines.map(()=>[])
  cues.forEach((c,index)=>{
    const first=lines.findIndex(l=>l.at===c.line)
    const last=lines.findLastIndex(l=>l.at<c.end && (c.end-l.at>=.32 || c.hits?.some(h=>h>=l.at)))
    if(last<=first)return
    for(let i=first;i<=last;i++){
      spans[i].push({c,index,edge:i===first?'start':i===last?'stop':'mid'})
    }
  })
  return spans
}
function rail({c,index,edge}){
  const label=esc(format('continuous',cueName(c))+' · '+time(c.at)+' – '+time(c.end))
  return `<span class="rail ${c.kind} ${edge} ${vocal(c)?'voice':''}" data-span="${index}" role="img" title="${label}" aria-label="${label}">${edge==='start'?'':icon(c.kind,13)}</span>`
}
function highlightText(l,cues){
  const sing=cues.find(c=>c.kind==='sing')
  if(!sing)return esc(l.text)
  const part=sing.label.replace(/[!！]$/, '').replace(/ ×\d+$/, '')
  const p=l.text.indexOf(part)
  if(p<0)return esc(l.text)
  const end=sing.label.includes('×')?p+part.length*sing.hits.length:p+part.length
  return esc(l.text.slice(0,p))+`<span class="sung">${esc(l.text.slice(p,end))}</span>`+esc(l.text.slice(end))
}
function drawSheet(){
  const {sections,cues}=activeSheet
  const spans=actionSpans(cues)
  $('#sections').innerHTML=sections.map((s,i)=>`<button data-sec="${i}"><i></i><span>${esc(sectionLabel(s))}</span><time>${time(s.at)}</time></button>`).join('')
  $('#lyrics').innerHTML=lines.map((l,i)=>{
    const sec=sections.findIndex(s=>s.at===l.at)
    const anchored=cues.filter(c=>c.line===l.at)
    return (sec===-1?'':`<button class="divider" data-sec="${sec}"><b>${String(sec+1).padStart(2,'0')}</b>${esc(sectionLabel(sections[sec]))}<i></i></button>`)+
    `<div class="lyric${spans[i].length?" hasSpan":""}">${spans[i].map(rail).join("")}<button class="words" data-line="${i}" title="${format("jumpTo",time(l.at))}"><time>${time(l.at)}</time><span lang="ja">${highlightText(l,anchored).replaceAll("Ω",'<span class="greek">Ω</span>')}</span></button><div class="marks">${anchored.map(c=>marker(c,cues.indexOf(c))).join('')}</div></div>`
  }).join('')+'<div class="endspace"></div>'
  rows=$$('.lyric');sectionBtns=$$('[data-sec]',$('#sections'))
  markers=$$('[data-cue]').map(el=>({el,c:cues[Number(el.dataset.cue)]}))
  current=section=-1
  applyOptions()
}
function applyOptions(){
  $('.songView').style.setProperty('--lyrics',textSize+'px')
  $('#lyrics').classList.toggle('wordsOnly',!showCalls)
  $('#switchCalls').setAttribute('aria-pressed',showCalls)
  update(pos(),true)
}
let found=[],match=0
function findLines(delta=0){
  const v=$('#find').value.trim()
  const q=key(v)
  found=[]
  rows.forEach((r,i)=>{
    r.classList.remove('found')
    if(q&&key(lines[i].text).includes(q))found.push(i)
  })
  match=delta&&found.length?(match+delta+found.length)%found.length:0
  $('#foundCount').textContent=q?found.length?`${match+1}/${found.length}`:'0/0':''
  if(found.length){
    setFollow(false)
    const el=rows[found[match]];el.classList.add('found');center(el,false)
  }
}
function songView(){
  const origin=fromShow&&shows.find(s=>s.id===fromShow[1])
  app.innerHTML=`<section class="songView">
  <aside class="outline">
    <div class="trackInfo"><div class="art">${cover(song)}</div><div class="meta">
    <h1 lang="ja">${esc(song.title)}</h1><div class="credit">${esc(song.artist)} <span>·</span> ${esc(song.units.map(k=>teams[k]).join(" / "))}</div>
    ${origin?`<a class="origin" aria-label="${esc(fmtShow(origin)+' '+showInfo(origin))}" href="#live/${origin.id}/${Number(fromShow[2])}">${icon('back',14)}<span>${esc(origin.name+' '+(L[origin.slot]||origin.slot))}</span> #${Number(fromShow[2])}</a>`:''}</div>
    ${btn('details','info',L.info)}</div>
    <div class="navtitle"><h2>${L.sectionTitle}</h2><small>${activeSheet.sections.length}</small></div>
    <div id="sections"></div>
  </aside>
  <section class="sheet paper">
  <div class="sheetbar"><h2>${L.lyrics}</h2><button class="subhead" data-do="jumpMenu"><span id="sectionName"></span>${icon('down',14)}</button><div id="beat" aria-hidden="true"></div>
  <div class="right">${btn('search','search',L.find,'','aria-expanded="false"')}
  <button class="switch" id="switchCalls" data-do="calls" aria-pressed="true"><span>${L.callsOn}</span><i></i></button>
  <span class="vr"></span>${btn('smaller','minus',L.smaller,'font')}<span class="font">A</span>${btn('larger','plus',L.larger,'font')}</div></div>
  <div class="findbar" hidden>${searchBox('find','',L.find)}<span id="foundCount"></span>${btn('findPrev','up',L.findPrev)}${btn('findNext','down',L.findNext)}${btn('search','x',L.closeFind)}</div>
  <div id="fileHint" hidden>${L.missing}　<button class="link" data-do="file">${L.pair}</button></div>
  <div id="lyrics" tabindex="0" aria-label="${L.synced}"></div>
  <button id="return" class="gone" data-do="follow">${icon('locate',17)}${L.follow}</button>
  </section></section>${transport()}<input type="file" hidden accept="audio/*" id="localFile">`
  follow=true
  drawSheet();initAudio();syncVolume()
  $('#volume').oninput=changeVolume
  $('.volumeBox').onfocusout=e=>{if(!e.currentTarget.contains(e.relatedTarget))volumePanel(false)}
  $('#rate').onchange=e=>{audio.playbackRate=+e.target.value}
  const progress=$('#progress')
  progress.oninput=()=>{seeking=true;$('#now').textContent=time(+progress.value);progress.style.setProperty('--pos',+progress.value*100/duration()+'%')}
  progress.onchange=()=>{seeking=false;const t=+progress.value;if(loop!==null)loop=getIndex(activeSheet.sections,t);seek(t)}
  progress.onpointercancel=()=>{seeking=false;update(pos(),true)}
  $('#find').oninput=()=>findLines()
  $('#find').onkeydown=e=>{if(!e.isComposing&&e.key==='Enter')findLines(e.shiftKey?-1:1)}
  const lyrics=$('#lyrics')
  for(const name of ['wheel','touchmove'])lyrics.addEventListener(name,()=>setFollow(false),{passive:true})
  lyrics.onpointerdown=e=>{if(e.offsetX>=lyrics.clientWidth)setFollow(false)}
  lyrics.onkeydown=e=>{if(['PageDown','PageUp','Home','End','ArrowUp','ArrowDown'].includes(e.key))setFollow(false)}
  $('#localFile').onchange=useFile
  update(pos(),true)
}


let fileUrl=null
function useFile(e){
  const file=e.target.files[0];if(!file)return
  const url=URL.createObjectURL(file),test=new Audio(url)
  const bad=()=>{URL.revokeObjectURL(url);toast(format('wrong',time(Math.round(track.duration))))}
  test.onerror=bad
  test.onloadedmetadata=()=>{
    if(!Number.isFinite(test.duration)||Math.abs(test.duration-track.duration)>1.2)return bad()
    if(fileUrl)URL.revokeObjectURL(fileUrl)
    fileUrl=url;audio.src=url;$('#fileHint').hidden=true
    toast(L.paired)
  }
}

function jumpMenu(){
  popup(L.jumpMenu,`<div class="jumpMenu">${activeSheet.sections.map((s,i)=>`<button data-sec="${i}" class="${section===i?'selected':''}">${esc(sectionLabel(s))} <time>${time(s.at)}</time></button>`).join('')}</div>`)
}
function changeVersion(k){
  activeSheet=track[k]
  const keep=follow
  drawSheet()
  if(!keep&&$('#find').value)findLines()
  modal.close()
  toast(L[k])
}

function settings(){
  popup(L.settings,`<div class="setting"><span>${L.size}</span>${btn('smaller','minus',L.smaller)}<output id="sizeVal">${textSize}</output>${btn('larger','plus',L.larger)}</div>
  <div class="setting"><span>${L.offset}</span>${btn('less','minus',L.less)}<output id="delay">${offset} ms</output>${btn('more','plus',L.more)}</div>
  <div class="setting"><span>${L.version}</span><select id="sheetPick" aria-label="${L.version}">${track.reviewed?opt('reviewed',L.reviewed,activeSheet===track.reviewed?'reviewed':''):''}${opt('draft',L.draft,activeSheet===track.draft?'draft':'')}</select></div>
  <div class="setting"><span>${L.volume}</span>${volumeRange('volumeSettings')}<output data-level></output></div>
  <div class="setting"><span>${L.audio}</span><button class="link" data-do="file">${icon('folder',17)}${L.local}</button>${fileUrl?'<button class="link" data-do="defaultFile">'+L.restore+'</button>':''}</div>
  <p class="muted small">${L.fileNote}</p>`)
  syncVolume()
  $('#volumeSettings').oninput=changeVolume
  $('#sheetPick').onchange=e=>changeVersion(e.target.value)
}
function reset(){Object.assign(catalog,{q:'',unit:'',live:'',ready:false,sort:'default',asc:true,page:1});prevCatalogY=0;catalogView()}
function page(n){catalog.page+=n;drawCatalog();window.scrollTo(0,0)}
function size(delta){
  textSize=clamp(textSize+delta,16,26);pref('size',textSize)
  if($('#sizeVal'))$('#sizeVal').textContent=textSize
  applyOptions()
}
function delay(delta){
  offset=clamp(offset+delta,-500,500);pref('offset',offset)
  $('#delay').textContent=offset+' ms';update(pos(),true)
}
function toggleFind(){
  const bar=$('.findbar')
  bar.hidden=!bar.hidden
  $('[data-do="search"]').setAttribute('aria-expanded',!bar.hidden)
  if(bar.hidden){$('#find').value='';findLines();if(follow)center(rows[current],false)}
  else $('#find').focus()
}
const actions={
  retry:render,jumpMenu,countIn,reverse:()=>sortBy(catalog.sort),close:()=>modal.close(),mode:()=>{dark=!dark;pref('dark',Number(dark));header()},
  prevPage:()=>page(-1),nextPage:()=>page(1),reset,details:()=>details(song),
  toggle:()=>audio.paused?startPlay():audio.pause(),prev:()=>gotoSection(section-1),next:()=>gotoSection(section+1),
  loop:toggleLoop,mute:toggleMute,volumePanel:()=>volumePanel(!$('.volumeBox').classList.contains('open')),
  settings,file:()=>{modal.close();$('#localFile').value='';$('#localFile').click()},
  defaultFile:()=>{modal.close();URL.revokeObjectURL(fileUrl);fileUrl=null;audio.removeAttribute("src");audio.load();initAudio();update(0,true)},
  smaller:()=>size(-1),larger:()=>size(1),less:()=>delay(-25),more:()=>delay(25),
  search:toggleFind,findPrev:()=>findLines(-1),findNext:()=>findLines(1),
  calls:()=>{showCalls=!showCalls;applyOptions()},
  follow:()=>{setFollow(true);center(rows[current])}
}
audio.volume=clamp(Number(loadPref('volume','1'))||0,0,1)
audio.onvolumechange=()=>{
  if(audio.volume)pref('lastVolume',audio.volume)
  syncVolume()
}
document.addEventListener('click',e=>{
  if(!e.target.closest('.volumeBox'))volumePanel(false)
  const el=e.target.closest('button,a');if(!el)return
  const d=el.dataset
  if(d.do)actions[d.do]?.()
  if(d.view&&catalog.view!==d.view){
    const first=(catalog.page-1)*site.pageSize[catalog.view]
    catalog.view=d.view;catalog.page=1+Math.floor(first/site.pageSize[d.view])
    pref('view',catalog.view);drawCatalog()
  }
  if(d.title){
    const s=songsById.get(d.title)
    if(!readyFor(s))details(s)
    else navigate(songPath(s,route==='live'?`/${edition}/${el.closest('.programRow').id.slice(6)}`:''))
  }
  if(d.sort)sortBy(d.sort)
  if(d.sec!==undefined){modal.close();gotoSection(+d.sec)}
  if(d.line!==undefined||d.cue!==undefined){
    const t=d.cue!==undefined?activeSheet.cues[+d.cue].at-.89:lines[+d.line].at
    if(loop!==null)loop=getIndex(activeSheet.sections,t)
    seek(t)
  }
})
document.addEventListener('keydown',e=>{
  if(route!=='song'||modal.open||e.isComposing||!$('#lyrics'))return
  if(e.key==='Escape'&&$('.volumeBox.open')){volumePanel(false);$('#volumeButton').focus();return}
  if(e.key==='Escape'&&!$('.findbar').hidden)return toggleFind()
  if(e.target.closest('select,input,button,a')||e.metaKey||e.ctrlKey||e.altKey)return
  if(e.key===' '){e.preventDefault();actions.toggle()}
  if(e.key==='/'){e.preventDefault();if($('.findbar').hidden)toggleFind();else $('#find').focus()}
  if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();seek(audio.currentTime+(e.key==='ArrowLeft'?-5:5))}
})

window.PJSK_TRACKS={}
function loadTrack(id){
  if(window.PJSK_TRACKS[id])return Promise.resolve(window.PJSK_TRACKS[id])
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src='data/'+id+'.js'
    script.onload=()=>resolve(window.PJSK_TRACKS[id])
    script.onerror=reject
    document.head.append(script)
  })
}
let navigation=0
async function render(){
  const revision=++navigation
  modal.close();cancelAnimationFrame(raf);clearInterval(demoTimer)
  if(route==='catalog')prevCatalogY=scrollY
  if(route==='live'&&!edition)prevShowsY=scrollY
  if(route==='song'){audio.pause();seeking=false}
  const bits=location.hash.slice(1).split('/')
  route=['catalog','live','guide'].includes(bits[0])?bits[0]:'song'
  if(route==='song'){
    const named=available.includes(bits[1])
    song=songsById.get(named?bits.splice(1,1)[0]:site.defaultTrack)
    fromShow=bits[1]?bits:null
  }
  document.title=(route==='song'?song.title:L[route])+' · '+site.name
  document.body.dataset.page=route
  header()
  if(route==='catalog')return catalogView()
  if(route==='live')return liveView(bits[1],bits[2])
  if(route==='guide')return guideView()
  window.scrollTo(0,0)
  app.replaceChildren()
  rows=[]
  let loaded
  try{loaded=await loadTrack(song.id)}catch{
    if(revision===navigation)app.innerHTML=`<div class="empty">${L.loadError} <button data-do="retry">${L.retry}</button></div>`
    return
  }
  if(revision!==navigation)return
  if(track!==loaded){
    if(track){
      audio.removeAttribute('src');audio.load()
      if(fileUrl)URL.revokeObjectURL(fileUrl)
    }
    track=loaded;lines=track.lines
    activeSheet=track.reviewed||track.draft
    fileUrl=null;loop=pendingSeek=null
  }
  songView()
}
if('scrollRestoration' in history)history.scrollRestoration='manual'
window.addEventListener('hashchange',render)
window.addEventListener('resize',()=>{if(route==='song')update(pos(),true)})
render()
// === Module: Cue SFX (Self-contained) ===
;(()=>{
  const cfg=window.PJSK_CATALOG?.cueSfx
  if(!cfg)return
  const T=(locale||'').startsWith('zh')
    ?{sfx:'动作音效',off:'关闭',hands:'仅手部动作',all:'全部动作',vol:'音效音量',lead:'音效提前量',test:'试听'}
    :{sfx:'Cue SFX',off:'Off',hands:'Hands only',all:'All cues',vol:'SFX volume',lead:'SFX lead',test:'Test'}
  const def=cfg.defaults||{}
  const [minOff,maxOff]=Array.isArray(cfg.offsetRangeMs)?cfg.offsetRangeMs:[-200,500]
  const offStep=Number(cfg.offsetStepMs??25)
  const lookahead=Number(cfg.lookaheadSec??.08)
  const vocalSet=new Set(cfg.vocalKinds||['reply','sing','alert'])
  const defMode=['off','hands','all'].includes(def.mode)?def.mode:'all'
  const defVol=clamp(Number(def.volume??.9),0,1)
  const defOff=clamp(Number(def.offsetMs??0),minOff,maxOff)
  let mode=['off','hands','all'].includes(loadPref('sfxMode',defMode))?loadPref('sfxMode',defMode):defMode
  let vol=Number(loadPref('sfxVolume',String(defVol))); if(!Number.isFinite(vol))vol=defVol; vol=clamp(vol,0,1)
  let sfxOffset=Number(loadPref('sfxOffset',String(defOff))); if(!Number.isFinite(sfxOffset))sfxOffset=defOff; sfxOffset=clamp(sfxOffset,minOff,maxOff)
  let ctx=null, out=null, noise=null, events=[], idx=0, sheet=null, lastT=-1, sfxRaf=0
  const active=new Set()
  const ensure=()=>{
    const AC=window.AudioContext||window.webkitAudioContext
    if(!AC)return null
    if(!ctx){
      try{ctx=new AC({latencyHint:'interactive'})}catch{ctx=new AC()}
      const comp=ctx.createDynamicsCompressor(), cc=cfg.compressor||{}
      comp.threshold.value=cc.threshold??-10; comp.knee.value=cc.knee??12; comp.ratio.value=cc.ratio??6
      comp.attack.value=cc.attack??.002; comp.release.value=cc.release??.08
      comp.connect(ctx.destination); out=comp
      const len=Math.floor(ctx.sampleRate*.14)
      noise=ctx.createBuffer(1,len,ctx.sampleRate)
      const ch=noise.getChannelData(0)
      for(let i=0;i<len;i++)ch[i]=(Math.random()*2-1)*Math.pow(1-i/len,1.6)
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
    return ctx
  }
  const getLead=c=>{
    const autoLat=(Number.isFinite(c?.outputLatency)?c.outputLatency:0)+(Number.isFinite(c?.baseLatency)?c.baseLatency:0)
    return autoLat+sfxOffset/1000
  }
  const unlock=()=>{
    const c=ensure(); if(!c)return
    try{const b=c.createBuffer(1,1,c.sampleRate),s=c.createBufferSource();s.buffer=b;s.connect(c.destination);s.start(0)}catch{}
    if(c.state==='suspended')c.resume().catch(()=>{})
  }
  for(const ev of ['pointerdown','touchstart','mousedown','keydown'])document.addEventListener(ev,unlock,{capture:true,passive:true})
  const trackNode=n=>{active.add(n);n.onended=()=>active.delete(n)}
  const stop=()=>{for(const n of active){try{n.stop()}catch{}} active.clear()}
  const tone=(c,t,f1,f2,d,g,tp='triangle')=>{
    const o=c.createOscillator(), gn=c.createGain()
    o.type=tp; o.frequency.setValueAtTime(f1,t)
    if(f2!==f1)o.frequency.exponentialRampToValueAtTime(f2,t+d)
    gn.gain.setValueAtTime(1e-4,t); gn.gain.linearRampToValueAtTime(g,t+.003); gn.gain.exponentialRampToValueAtTime(1e-4,t+d)
    o.connect(gn); gn.connect(out); trackNode(o); o.start(t); o.stop(t+d+.015)
  }
  const hitNoise=(c,t,f,q,d,g)=>{
    const n=c.createBufferSource(), flt=c.createBiquadFilter(), gn=c.createGain()
    n.buffer=noise; flt.type='bandpass'; flt.frequency.setValueAtTime(f,t); flt.Q.setValueAtTime(q,t)
    gn.gain.setValueAtTime(1e-4,t); gn.gain.linearRampToValueAtTime(g,t+.002); gn.gain.exponentialRampToValueAtTime(1e-4,t+d)
    n.connect(flt); flt.connect(gn); gn.connect(out); trackNode(n); n.start(t); n.stop(t+d+.015)
  }
  const play=(k,when)=>{
    const c=ensure(); if(!c||vol<=0)return
    const baseT=Math.max(c.currentTime,when??c.currentTime)
    const layers=cfg.voices?.[k]||cfg.defaultVoice||[]
    for(const l of layers){
      const t=baseT+(l.delay||0), g=vol*(l.gain??.7)
      if(l.type==='noise')hitNoise(c,t,l.freq??1600,l.q??1,l.dur??.07,g)
      else tone(c,t,l.f1??988,l.f2??l.f1??988,l.dur??.08,g,l.wave||'triangle')
    }
  }
  const syncSheet=()=>{
    if(!activeSheet||activeSheet===sheet)return
    sheet=activeSheet; events=[]
    for(const c of sheet.cues){
      const v=vocalSet.has(c.kind)
      for(const t of (c.hits?.length?c.hits:[c.at]))events.push({t,kind:c.kind,vocal:v})
    }
    events.sort((a,b)=>a.t-b.t); reset(audio.currentTime)
  }
  const reset=(t=audio.currentTime)=>{
    stop(); let lo=0, hi=events.length, target=t+Math.max(0,getLead(ctx))-.015
    while(lo<hi){const m=(lo+hi)>>1; if(events[m].t<target)lo=m+1; else hi=m}
    idx=lo; lastT=t
  }
  const loop=()=>{
    if(route!=='song'||audio.paused){stop();return}
    syncSheet()
    if(mode==='off'||vol<=0||!showCalls){stop()}
    else if(!seeking&&!audio.seeking&&events.length){
      const c=ensure(), now=audio.currentTime, rate=audio.playbackRate||1
      if(c&&c.state==='running'){
        if(lastT>=0&&Math.abs(now-lastT)>.15)reset(now)
        lastT=now
        const lead=getLead(c), eff=now+lead, ahead=lookahead*rate
        while(idx<events.length&&events[idx].t<eff-.05)idx++
        while(idx<events.length&&events[idx].t<=eff+ahead){
          const ev=events[idx++]
          if(mode==='all'||!ev.vocal)play(ev.kind,c.currentTime+Math.max(0,(ev.t-eff)/rate))
        }
      }
    }
    sfxRaf=requestAnimationFrame(loop)
  }
  audio.addEventListener('play',()=>{if(mode!=='off')ensure();syncSheet();reset(audio.currentTime);cancelAnimationFrame(sfxRaf);loop()})
  audio.addEventListener('pause',()=>{cancelAnimationFrame(sfxRaf);stop()})
  audio.addEventListener('seeked',()=>reset(audio.currentTime))
  audio.addEventListener('ratechange',()=>reset(audio.currentTime))
  const bumpLead=d=>{
    sfxOffset=clamp(sfxOffset+d,minOff,maxOff); pref('sfxOffset',sfxOffset)
    if($('#sfxLeadVal'))$('#sfxLeadVal').textContent=(sfxOffset>0?'+':'')+sfxOffset+' ms'
    reset(audio.currentTime)
  }
  const origSettings=actions.settings
  actions.settings=()=>{
    origSettings()
    const volRow=$('#volumeSettings')?.closest('.setting')
    if(!volRow||$('#sfxMode'))return
    volRow.insertAdjacentHTML('afterend',
      `<div class="setting"><span>${T.sfx}</span><select id="sfxMode" aria-label="${T.sfx}">${opt('off',T.off,mode)}${opt('hands',T.hands,mode)}${opt('all',T.all,mode)}</select><button type="button" class="link" data-do="testSfx">${T.test}</button></div>`+
      `<div class="setting"><span>${T.vol}</span><input type="range" id="sfxVolume" min="0" max="100" step="1" value="${Math.round(vol*100)}" aria-label="${T.vol}"><output id="sfxLevel">${Math.round(vol*100)}%</output></div>`+
      `<div class="setting"><span>${T.lead}</span>${btn('sfxLess','minus',L.less)}<output id="sfxLeadVal">${(sfxOffset>0?'+':'')+sfxOffset} ms</output>${btn('sfxMore','plus',L.more)}</div>`)
    $('#sfxMode').onchange=e=>{mode=e.target.value;pref('sfxMode',mode);if(mode==='off')stop();else{unlock();reset(audio.currentTime)}}
    $('#sfxVolume').oninput=e=>{vol=+e.target.value/100;pref('sfxVolume',vol);$('#sfxLevel').textContent=Math.round(vol*100)+'%'}
  }
  actions.sfxLess=()=>bumpLead(-offStep)
  actions.sfxMore=()=>bumpLead(offStep)
  actions.testSfx=async()=>{
    if(vol<=0){vol=defVol;pref('sfxVolume',vol);if($('#sfxVolume'))$('#sfxVolume').value=Math.round(vol*100);if($('#sfxLevel'))$('#sfxLevel').textContent=Math.round(vol*100)+'%'}
    const c=ensure(); if(!c)return
    if(c.state==='suspended')try{await c.resume()}catch{}
    const seq=cfg.testSequence||[{kind:'clap',delay:.02},{kind:'hit',delay:.22},{kind:'jump',delay:.42}]
    for(const item of seq)play(item.kind,c.currentTime+(item.delay||0))
  }
})()
// === End Module: Cue SFX ===
