import { safeEditorHref, safeEditorImage } from '../public/rich-editor-model.js';

const BLOCK_TYPES=new Set(['paragraph','heading2','heading3','heading4','quote','image','listItem']);
const MARK_KEYS=new Set(['bold','italic','underline','size','color','link']);
const SIZES=new Set(['small','normal','large','xlarge']);
const COLOR=/^#[0-9A-Fa-f]{6}$/;
const MAX_BLOCKS=1500;
const MAX_TEXT=80000;

const fail=message=>{const error=new Error(message);error.code='INVALID_RICH_TEXT';throw error;};
const own=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
const object=value=>value&&typeof value==='object'&&!Array.isArray(value);
const bounded=(value,max,label,{required=false}={})=>{
  if(typeof value!=='string')fail(`${label} không đúng định dạng.`);
  if(value.length>max)fail(`${label} vượt giới hạn cho phép.`);
  if(required&&!value.trim())fail(`${label} không được để trống.`);
  return value;
};
const exactKeys=(value,allowed,label)=>{
  for(const key of Object.keys(value))if(!allowed.has(key))fail(`${label} chứa định dạng không được hỗ trợ.`);
};

export function normalizeRichHref(value){
  const href=safeEditorHref(value);
  if(!href)fail('Liên kết không đúng định dạng.');
  return href;
}

function normalizeMarks(value){
  if(value===undefined)return{};
  if(!object(value))fail('Định dạng chữ không hợp lệ.');
  exactKeys(value,MARK_KEYS,'Định dạng chữ');
  const marks={};
  for(const key of ['bold','italic','underline']){
    if(own(value,key)&&typeof value[key]!=='boolean')fail('Định dạng chữ không hợp lệ.');
    if(value[key]===true)marks[key]=true;
  }
  if(own(value,'size')){
    if(!SIZES.has(value.size)&&!(Number.isInteger(value.size)&&value.size>=12&&value.size<=30))fail('Cỡ chữ không hợp lệ.');
    marks.size=value.size;
  }
  if(own(value,'color')){
    if(typeof value.color!=='string'||!COLOR.test(value.color))fail('Màu chữ không hợp lệ.');
    marks.color=value.color.toUpperCase();
  }
  if(own(value,'link')){
    if(!object(value.link))fail('Liên kết không đúng định dạng.');
    exactKeys(value.link,new Set(['href','newTab']),'Liên kết');
    if(own(value.link,'newTab')&&typeof value.link.newTab!=='boolean')fail('Liên kết không đúng định dạng.');
    marks.link={href:normalizeRichHref(value.link.href),newTab:value.link.newTab===true};
  }
  return marks;
}

function normalizeId(value,index){
  const id=typeof value==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(value)?value:`block-${index+1}`;
  return id;
}

export function normalizeRichDocument(input){
  if(!object(input)||input.version!==1||!Array.isArray(input.blocks))fail('Nội dung có định dạng không hợp lệ.');
  if(input.blocks.length>MAX_BLOCKS)fail('Nội dung vượt giới hạn 1.500 khối.');
  const ids=new Set();
  let total=0;
  const blocks=input.blocks.map((source,index)=>{
    if(!object(source)||!BLOCK_TYPES.has(source.type))fail('Nội dung chứa loại khối không được hỗ trợ.');
    const id=normalizeId(source.id,index);
    if(ids.has(id))fail('Nội dung có mã khối bị trùng.');
    ids.add(id);
    if(source.type==='image'){
      exactKeys(source,new Set(['id','type','src','alt','caption']),'Khối ảnh');
      const src=safeEditorImage(source.src);
      if(!src)fail('Đường dẫn ảnh không hợp lệ.');
      const alt=bounded(source.alt,300,'Mô tả ảnh',{required:true});
      const caption=source.caption===undefined?'':bounded(source.caption,1000,'Chú thích ảnh');
      total+=alt.length+caption.length;
      if(total>MAX_TEXT)fail('Nội dung vượt giới hạn 80.000 ký tự.');
      return{id,type:'image',src,alt,caption};
    }
    exactKeys(source,new Set(['id','type','children','align',...(source.type==='listItem'?['listStyle']:[])]),'Khối nội dung');
    if(source.type==='listItem'&&!['disc','square','decimal','check'].includes(source.listStyle))fail('Kiểu danh sách không hợp lệ.');
    if(!Array.isArray(source.children)||source.children.length===0)fail('Khối nội dung cần có văn bản.');
    const children=source.children.map(run=>{
      if(!object(run))fail('Nội dung chữ không đúng định dạng.');
      exactKeys(run,new Set(['text','marks']),'Nội dung chữ');
      const text=bounded(run.text,MAX_TEXT,'Nội dung chữ');
      total+=text.length;
      if(total>MAX_TEXT)fail('Nội dung vượt giới hạn 80.000 ký tự.');
      return{text,marks:normalizeMarks(run.marks)};
    });
    if(source.align!==undefined&&!['left','center','right','justify'].includes(source.align))fail('Căn đoạn không hợp lệ.');return{id,type:source.type,...(source.type==='listItem'?{listStyle:source.listStyle}:{}),children,...(source.align?{align:source.align}:{})};
  });
  return{version:1,blocks};
}

export function richDocumentToPlainText(input){
  const document=normalizeRichDocument(input);
  return document.blocks.map(block=>block.type==='image'?(block.caption||block.alt):block.children.map(run=>run.text).join('')).join('\n\n');
}

function renderRun(run,escapeHtml){
  const marks=run.marks;
  let html=escapeHtml(run.text).replaceAll('\n','<br>');
  if(marks.bold)html=`<strong>${html}</strong>`;
  if(marks.italic)html=`<em>${html}</em>`;
  if(marks.underline)html=`<u>${html}</u>`;
  if(marks.size||marks.color){
    const className=typeof marks.size==='string'?` class="rich-size-${marks.size}"`:'';
    const styles=[marks.color?`color:${marks.color}`:'',typeof marks.size==='number'?`font-size:${marks.size}px`:''].filter(Boolean).join(';');const style=styles?` style="${styles}"`:'';
    html=`<span${className}${style}>${html}</span>`;
  }
  if(marks.link){
    const external=marks.link.newTab?' target="_blank" rel="noopener noreferrer"':'';
    html=`<a href="${escapeHtml(marks.link.href)}"${external}>${html}</a>`;
  }
  return html;
}

export function renderRichDocument(input,escapeHtml){
  const document=normalizeRichDocument(input);
  let listStyle=null;
  const closeList=()=>{if(!listStyle)return '';const tag=listStyle==='decimal'?'ol':'ul';listStyle=null;return `</${tag}>`;};
  const html=document.blocks.map(block=>{
    if(block.type==='listItem'){
      let prefix='';if(listStyle!==block.listStyle){prefix=closeList();listStyle=block.listStyle;prefix+=`<${listStyle==='decimal'?'ol':'ul'} class="rich-list rich-list-${listStyle}">`;}
      return `${prefix}<li class="${block.align?'rich-align-'+block.align:''}">${block.children.map(run=>renderRun(run,escapeHtml)).join('')}</li>`;
    }
    const prefix=closeList();
    if(block.type==='image'){
      const caption=block.caption?`<figcaption>${escapeHtml(block.caption)}</figcaption>`:'';
      return `${prefix}<figure><img src="${escapeHtml(block.src)}" alt="${escapeHtml(block.alt)}" loading="lazy">${caption}</figure>`;
    }
    const tag={paragraph:'p',heading1:'h1',heading2:'h2',heading3:'h3',heading4:'h4',quote:'blockquote'}[block.type];
    return `${prefix}<${tag}${block.align?` class="rich-align-${block.align}"`: ''}>${block.children.map(run=>renderRun(run,escapeHtml)).join('')}</${tag}>`;
  }).join('');
  return html+closeList();
}
