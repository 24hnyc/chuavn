const MAX_BLOCKS=1500;
const COLOR=/^#[0-9A-Fa-f]{6}$/;
const CONTROL=/[\u0000-\u001F\u007F\\]/;
export const informationImagePath = /^\/anh-thong-tin\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/;
export function dataImageToFile(value,name='pasted-image.png'){
 const match=/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]*={0,2})$/.exec(value||'');
 if(!match||!match[2]||match[2].length>5_592_408)throw Error('Ảnh dán không hợp lệ hoặc vượt 4 MB.');
 const bytes=Uint8Array.from(atob(match[2]),c=>c.charCodeAt(0));if(bytes.length>4*1024*1024)throw Error('Ảnh vượt 4 MB.');return new File([bytes],name,{type:match[1]});
}

export function legacyBodyToDocument(value,existing){
  if(existing&&existing.version===1&&Array.isArray(existing.blocks))return structuredClone(existing);
  const parts=String(value??'').trim().split(/\r?\n[ \t]*\r?\n/);
  const folded=parts.length<=MAX_BLOCKS?parts:[...parts.slice(0,MAX_BLOCKS-1),parts.slice(MAX_BLOCKS-1).join('\n\n')];
  return {version:1,blocks:folded.map((block,index)=>{
    const heading=/^(#{2,3}) ([^\r\n]+)$/.exec(block.trim());
    return {id:`legacy-${index+1}`,type:heading?'heading'+heading[1].length:'paragraph',
      children:[{text:heading?heading[2]:block,marks:{}}]};
  })};
}

export function safeEditorHref(value){
  if(typeof value!=='string'||!value||value.length>2048||CONTROL.test(value))return null;
  if(value.startsWith('/')){
    if(value.startsWith('//'))return null;
    try{new URL(value,'https://chuavn.top');return value;}catch{return null;}
  }
  try{const parsed=new URL(value);return ['http:','https:'].includes(parsed.protocol)?parsed.href:null;}catch{return null;}
}

export function safeEditorImage(value) {
  if (typeof value !== 'string' || !value || value.length > 2048 || CONTROL.test(value)) return null;
  if (informationImagePath.test(value) || /^\/[\w.-]+\.(?:jpe?g|png|webp)$/i.test(value)) return value;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export function normalizeEditorColor(value){
  return typeof value==='string'&&COLOR.test(value)?value.toUpperCase():null;
}

export function claimUniqueBlockId(candidate,used,makeId){
  let value=typeof candidate==='string'?candidate:'';
  while(!value||used.has(value))value=String(makeId());
  used.add(value);return value;
}

export function canEditExistingLink(anchor,root){
  return Boolean(anchor?.isConnected&&root?.contains?.(anchor));
}

