// Keep the original title readable without introducing path or URL delimiters.
export function assetStem({id,title}){
  const name=title.trim().normalize('NFC')
    .replace(/[<>:"/\\|?*#%]/g,ch=>String.fromCharCode(ch.charCodeAt(0)+0xfee0))
    .replace(/\.+$/,dots=>'．'.repeat(dots.length))
  if(!/^pjsk-[1-9]\d*$/.test(id)||!name||/[\x00-\x1f]/.test(name))throw Error('无效的曲目名称 '+id)
  return id+'_'+name
}
