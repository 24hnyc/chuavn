import {flattenNestedLists} from './rich-list-dom.js';
import {bindLinkPopover} from './rich-link-popover.js';
import {cleanClipboard,uploadClipboardImages} from './rich-paste.js';
import {canEditExistingLink,claimUniqueBlockId,legacyBodyToDocument,normalizeEditorColor,safeEditorHref,safeEditorImage} from './rich-editor-model.js';

const blockTags={paragraph:'p',heading1:'h1',heading2:'h2',heading3:'h3',heading4:'h4',quote:'blockquote'};
const typeFromTag={P:'paragraph',DIV:'paragraph',H1:'heading2',H2:'heading2',H3:'heading3',H4:'heading4',BLOCKQUOTE:'quote'};
const commandSizes={'1':'small','2':'small','3':'normal','4':'large','5':'large','6':'xlarge','7':'xlarge'};
const editorBlockTags=new Set(['P','DIV','H1','H2','H3','H4','BLOCKQUOTE','FIGURE','UL','OL']);
const id=()=>globalThis.crypto?.randomUUID?.()||`block-${Date.now()}-${Math.random().toString(36).slice(2)}`;

function appendRun(parent,run){
  let node=document.createTextNode(String(run.text??'')),marks=run.marks||{};
  if(marks.bold){const element=document.createElement('strong');element.append(node);node=element;}
  if(marks.italic){const element=document.createElement('em');element.append(node);node=element;}
  if(marks.underline){const element=document.createElement('u');element.append(node);node=element;}
  if(marks.size||marks.color){const element=document.createElement('span');if(marks.size){element.dataset.richSize=marks.size;if(typeof marks.size==='number')element.style.fontSize=marks.size+'px';}if(marks.color)element.style.color=marks.color;element.append(node);node=element;}
  if(marks.link?.href){const element=document.createElement('a');element.href=marks.link.href;if(marks.link.newTab){element.target='_blank';element.rel='noopener noreferrer';}element.append(node);node=element;}
  parent.append(node);
}

function imageFigure({id:blockId,src,alt,caption}){
  const figure=document.createElement('figure');
  figure.dataset.blockId=blockId||id();
  figure.contentEditable='false';
  const image=document.createElement('img');
  image.src=src;
  image.alt=alt;
  figure.append(image);
  if(caption){
    const figcaption=document.createElement('figcaption');
    figcaption.textContent=caption;
    figure.append(figcaption);
  }
  const remove=document.createElement('button');
  remove.type='button';
  remove.className='quiet';
  remove.setAttribute('data-remove-image','');
  remove.textContent='Xóa ảnh';
  figure.append(remove);
  return figure;
}

function renderDocument(root,value,fallbackBody){
  const rich=legacyBodyToDocument(fallbackBody,value);root.replaceChildren();
  let list=null;
  for(const block of rich.blocks){
    if(block.type==='listItem'){
      if(!list||list.dataset.listStyle!==block.listStyle){list=document.createElement(block.listStyle==='decimal'?'ol':'ul');list.dataset.listStyle=block.listStyle;list.className='rich-list rich-list-'+block.listStyle;root.append(list);}
      const item=document.createElement('li');item.dataset.blockId=block.id||id();if(block.align)item.style.textAlign=block.align;for(const run of block.children||[])appendRun(item,run);if(!item.hasChildNodes())item.append(document.createElement('br'));list.append(item);continue;
    }
    list=null;
    if(block.type==='image'){root.append(imageFigure(block));continue;}
    const element=document.createElement(blockTags[block.type]||'p');element.dataset.blockId=block.id||id();if(block.align)element.style.textAlign=block.align;
    for(const run of block.children||[])appendRun(element,run);
    if(!element.hasChildNodes())element.append(document.createElement('br'));
    root.append(element);
  }
  if(!root.children.length){const paragraph=document.createElement('p');paragraph.dataset.blockId=id();paragraph.append(document.createElement('br'));root.append(paragraph);}
}

function marksForNode(node,root){
  const marks={};let element=node.nodeType===Node.ELEMENT_NODE?node:node.parentElement;
  while(element&&element!==root){
    const tag=element.tagName;
    if(tag==='STRONG'||tag==='B')marks.bold=true;
    if(tag==='EM'||tag==='I')marks.italic=true;
    if(tag==='U')marks.underline=true;
    if(tag==='A')marks.link={href:element.getAttribute('href')||'',newTab:element.target==='_blank'};
    if(tag==='FONT'){
      const size=commandSizes[element.getAttribute('size')];if(size&&marks.size===undefined)marks.size=size;
      const color=normalizeEditorColor(element.getAttribute('color'));if(color&&marks.color===undefined)marks.color=color;
    }
    const richSize=element.dataset?.richSize;if(marks.size===undefined&&['small','normal','large','xlarge'].includes(richSize))marks.size=richSize;else if(/^\d+$/.test(richSize||'')&&Number(richSize)>=12&&Number(richSize)<=30&&marks.size===undefined)marks.size=Number(richSize);
    const color=normalizeEditorColor(element.style?.color)||rgbToHex(element.style?.color);if(color&&marks.color===undefined)marks.color=color;
    element=element.parentElement;
  }
  if(marks.link&&!safeEditorHref(marks.link.href))delete marks.link;
  return marks;
}

function rgbToHex(value){
  const match=/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(value||'');
  if(!match)return null;const parts=match.slice(1).map(Number);if(parts.some(part=>part<0||part>255))return null;
  return'#'+parts.map(part=>part.toString(16).padStart(2,'0')).join('').toUpperCase();
}

function inlineRuns(block,root){
  const runs=[];
  const walker=document.createTreeWalker(block,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT,{acceptNode(node){
    if(node.nodeType===Node.ELEMENT_NODE&&node.tagName==='BR')return NodeFilter.FILTER_ACCEPT;
    if(node.nodeType===Node.TEXT_NODE)return NodeFilter.FILTER_ACCEPT;
    return NodeFilter.FILTER_SKIP;
  }});
  let node;while((node=walker.nextNode())){
    const text=node.nodeType===Node.ELEMENT_NODE?'\n':(node.nodeValue||'').replaceAll('\u200B','');if(!text)continue;
    const marks=marksForNode(node,root),previous=runs.at(-1);
    if(previous&&JSON.stringify(previous.marks)===JSON.stringify(marks))previous.text+=text;else runs.push({text,marks});
  }
  if(!runs.length)runs.push({text:'',marks:{}});
  return runs;
}

function normalizeRootBlocks(root){
  for(const nested of [...root.querySelectorAll('p p,p h1,p h2,p h3,p h4,p blockquote,p figure,p ul,p ol,div ul,div ol')]){const parent=nested.parentElement;if(parent?.parentElement===root){const tail=document.createElement('p');while(nested.nextSibling)tail.append(nested.nextSibling);parent.after(nested);if(tail.hasChildNodes())nested.after(tail);}}
  flattenNestedLists(root);let paragraph=null;
  for(const node of [...root.childNodes]){
    if(node.nodeType===Node.ELEMENT_NODE&&editorBlockTags.has(node.tagName)){paragraph=null;continue;}
    if(node.nodeType===Node.TEXT_NODE&&!node.nodeValue){node.remove();continue;}
    if(!paragraph){paragraph=document.createElement('p');paragraph.dataset.blockId=id();root.insertBefore(paragraph,node);}
    paragraph.append(node);
  }
}

function readDocument(root){
  normalizeRootBlocks(root);const blocks=[],usedIds=new Set();
  for(const child of [...root.children]){
    if(['UL','OL'].includes(child.tagName)){
      const listStyle=['disc','square','decimal','check'].includes(child.dataset.listStyle)?child.dataset.listStyle:child.tagName==='OL'?'decimal':'disc';
      for(const item of child.querySelectorAll(':scope > li')){const itemId=claimUniqueBlockId(item.dataset.blockId,usedIds,id);item.dataset.blockId=itemId;blocks.push({id:itemId,type:'listItem',listStyle,children:inlineRuns(item,root),...(['left','center','right','justify'].includes(item.style.textAlign)?{align:item.style.textAlign}:{})});}continue;
    }
    const blockId=claimUniqueBlockId(child.dataset.blockId,usedIds,id);child.dataset.blockId=blockId;
    if(child.tagName==='FIGURE'){
      const image=child.querySelector('img');if(!image)continue;
      blocks.push({id:blockId,type:'image',src:image.getAttribute('src')||'',alt:image.getAttribute('alt')||'',caption:child.querySelector('figcaption')?.textContent||''});continue;
    }
    blocks.push({id:blockId,type:typeFromTag[child.tagName]||'paragraph',children:inlineRuns(child,root),...(['left','center','right','justify'].includes(child.style.textAlign)?{align:child.style.textAlign}:{})});
  }
  if(!blocks.length)blocks.push({id:id(),type:'paragraph',children:[{text:'',marks:{}}]});
  return{version:1,blocks};
}

function selectionInside(root){
  const selection=document.getSelection();if(!selection?.rangeCount)return false;
  const range=selection.getRangeAt(0);return root.contains(range.commonAncestorContainer);
}

function selectedText(){return document.getSelection()?.toString()||'';}

function command(command,value=null){
  document.execCommand('styleWithCSS',false,false);
  return document.execCommand(command,false,value);
}

export function createRichEditor({container,value,fallbackBody='',uploadFile,onImageUpload=uploadFile,onBusy=()=>{},onStatus=()=>{}}){
  let active=true,savedRange=null,uploadTicket=0,editingLink=null;
  container.innerHTML=`<div class="rich-editor" data-rich-editor>
    <div class="rich-toolbar" role="toolbar" aria-label="Định dạng nội dung bài viết">
      <select data-rich-block aria-label="Kiểu đoạn"><option value="p">Đoạn văn</option><option value="h2">Tiêu đề mục</option><option value="h3">Tiêu đề phụ</option><option value="blockquote">Trích dẫn</option></select>
      <div class="rich-tool-group"><button type="button" data-rich-command="bold" aria-label="In đậm" aria-pressed="false"><strong>B</strong></button><button type="button" data-rich-command="italic" aria-label="In nghiêng" aria-pressed="false"><em>I</em></button><button type="button" data-rich-command="underline" aria-label="Gạch chân" aria-pressed="false"><u>U</u></button></div>
      <select data-rich-list aria-label="Danh sách"><option value="">Danh sách</option><option value="disc">Dấu đầu dòng</option><option value="decimal">Đánh số</option></select>
      <div class="rich-tool-group"><button type="button" data-rich-link>Chèn liên kết</button><button type="button" data-rich-image>Chèn ảnh</button></div>
      <div class="rich-tool-group"><button type="button" data-rich-command="undo" aria-label="Hoàn tác">↶</button><button type="button" data-rich-command="redo" aria-label="Làm lại">↷</button></div>
    </div>
    <div class="rich-canvas" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Nội dung" spellcheck="true"></div>
    <dialog class="rich-dialog" data-rich-link-dialog aria-labelledby="rich-link-title">
      <div class="rich-dialog-head"><h3 id="rich-link-title">Chèn liên kết</h3><button type="button" class="quiet" data-rich-link-close aria-label="Đóng">×</button></div>
      <div class="rich-fields">
        <label class="field">Chữ hiển thị<input data-rich-link-text></label>
        <label class="field">Đường dẫn<input data-rich-link-href placeholder="/kinh-phat hoặc https://..."></label>
        <label class="check"><input type="checkbox" data-rich-link-new> Mở trong tab mới</label>
      </div>
      <p class="feedback error" data-rich-link-error role="alert"></p>
      <div class="rich-dialog-actions"><button type="button" class="quiet" data-rich-unlink>Bỏ liên kết</button><button type="button" class="primary" data-rich-link-apply>Áp dụng</button></div>
    </dialog>
    <dialog class="rich-dialog" data-rich-image-dialog aria-labelledby="rich-image-title">
      <div class="rich-dialog-head"><h3 id="rich-image-title">Chèn ảnh vào bài</h3><button type="button" class="quiet" data-rich-image-close aria-label="Đóng">×</button></div>
      <div class="rich-fields">
        <label class="field">Ảnh từ máy (JPG, PNG, WebP tối đa 4 MB)<input type="file" accept="image/png,image/jpeg,image/webp" data-rich-image-upload></label>
        <label class="field">Hoặc đường dẫn ảnh<input data-rich-image-url placeholder="https://..."></label>
        <label class="field">Mô tả ảnh (bắt buộc)<input data-rich-image-alt maxlength="300"></label>
        <label class="field">Chú thích ảnh<input data-rich-image-caption maxlength="1000"></label>
      </div>
      <p class="feedback" data-rich-image-error role="status"></p>
      <div class="rich-dialog-actions"><button type="button" class="primary" data-rich-image-insert>Chèn ảnh</button></div>
    </dialog>
  </div>`;
  const root=container.querySelector('.rich-canvas'),toolbar=container.querySelector('.rich-toolbar'),linkDialog=container.querySelector('[data-rich-link-dialog]'),imageDialog=container.querySelector('[data-rich-image-dialog]');
  renderDocument(root,value,fallbackBody);

  const saveRange=()=>{if(selectionInside(root)){const selection=document.getSelection();savedRange=selection.getRangeAt(0).cloneRange();}};
  const restoreRange=()=>{if(!savedRange||!active)return false;const selection=document.getSelection();selection.removeAllRanges();selection.addRange(savedRange);return true;};
  const sync=()=>{
    if(!active)return;
    normalizeRootBlocks(root);
    updateToolbar();
  };
  const updateToolbar=()=>{
    if(!selectionInside(root))return;
    saveRange();
    for(const name of ['bold','italic','underline']){
      toolbar.querySelector('[data-rich-command="'+name+'"]').setAttribute('aria-pressed',String(document.queryCommandState(name)));
    }
    const block=String(document.queryCommandValue('formatBlock')||'p').replace(/[<>]/g,'').toLowerCase();
    toolbar.querySelector('[data-rich-block]').value=['h2','h3','blockquote'].includes(block)?block:'p';
    const anchor=document.getSelection()?.anchorNode;
    const list=(anchor?.nodeType===Node.ELEMENT_NODE?anchor:anchor?.parentElement)?.closest('ul,ol');
    toolbar.querySelector('[data-rich-list]').value=list?(list.tagName==='OL'?'decimal':'disc'):'';
  };
  const focusAtSelection=()=>{
    root.focus();
    if(restoreRange() || selectionInside(root))return;
    const range=document.createRange();
    range.selectNodeContents(root);
    range.collapse(false);
    const selection=document.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  };
  const exec=(name,value=null)=>{focusAtSelection();command(name,value);saveRange();sync();};

  root.addEventListener('input',sync);
  root.addEventListener('drop',event=>event.preventDefault());
  root.addEventListener('keyup',()=>{saveRange();updateToolbar();});
  root.addEventListener('mouseup',()=>{saveRange();updateToolbar();});
  root.addEventListener('paste',async event=>{
 event.preventDefault();saveRange();const clipboard=event.clipboardData,clean=cleanClipboard(clipboard?.getData('text/html')||'',clipboard?.getData('text/plain')||'');
 const selection=document.getSelection();if(!selection?.rangeCount)return;const range=selection.getRangeAt(0);range.deleteContents();const tail=clean.fragment.lastChild;let block=range.startContainer.nodeType===Node.ELEMENT_NODE?range.startContainer:range.startContainer.parentElement;while(block&&block!==root&&block.parentElement!==root)block=block.parentElement;if(block&&block!==root){const afterRange=range.cloneRange();afterRange.setEnd(block,block.childNodes.length);const after=afterRange.extractContents(),paragraph=['UL','OL'].includes(block.tagName)?block.cloneNode(false):document.createElement('p');delete paragraph.dataset.blockId;paragraph.append(after);block.after(clean.fragment);if(paragraph.textContent?.trim()||paragraph.querySelector('img'))tail?.after(paragraph);}else range.insertNode(clean.fragment);if(tail){range.setStartAfter(tail);range.collapse(true);selection.removeAllRanges();selection.addRange(range);}saveRange();sync();
 if(clean.images.length){onBusy(true);try{await uploadClipboardImages(clean.images,onImageUpload,()=>active,onStatus);if(active)sync();}finally{onBusy(false);}}
 });
  document.addEventListener('selectionchange',updateToolbar);
  toolbar.addEventListener('mousedown',event=>{if(event.target.closest('button')){saveRange();event.preventDefault();}});
  toolbar.querySelectorAll('[data-rich-command]').forEach(button=>button.addEventListener('click',()=>exec(button.dataset.richCommand)));
  toolbar.querySelector('[data-rich-block]').addEventListener('change',event=>exec('formatBlock',event.target.value));
  toolbar.querySelector('[data-rich-list]').addEventListener('change',event=>{
    const style=event.target.value;root.focus();restoreRange();const selection=document.getSelection();let element=selection?.anchorNode?.nodeType===Node.ELEMENT_NODE?selection.anchorNode:selection?.anchorNode?.parentElement;let list=element?.closest('ul,ol');
    if(!style){if(list)command(list.tagName==='OL'?'insertOrderedList':'insertUnorderedList');}
    else{const tag=style==='decimal'?'OL':'UL';if(!list||list.tagName!==tag)command(style==='decimal'?'insertOrderedList':'insertUnorderedList');element=selection?.anchorNode?.nodeType===Node.ELEMENT_NODE?selection.anchorNode:selection?.anchorNode?.parentElement;list=element?.closest('ul,ol');if(list&&root.contains(list)){list.dataset.listStyle=style;list.className='rich-list rich-list-'+style;}}
    saveRange();sync();
  });
  toolbar.querySelector('[data-rich-link]').addEventListener('click',()=>{
    focusAtSelection();const selection=document.getSelection(),anchor=(selection?.anchorNode?.nodeType===Node.ELEMENT_NODE?selection.anchorNode:selection?.anchorNode?.parentElement)?.closest?.('a');
    editingLink=canEditExistingLink(anchor,root)?anchor:null;
    linkDialog.querySelector('[data-rich-link-text]').value=anchor?.textContent||selectedText();linkDialog.querySelector('[data-rich-link-href]').value=anchor?.getAttribute('href')||'';linkDialog.querySelector('[data-rich-link-new]').checked=anchor?.target==='_blank';linkDialog.querySelector('[data-rich-link-error]').textContent='';linkDialog.showModal();
  });
  linkDialog.querySelector('[data-rich-link-apply]').addEventListener('click',()=>{
    const text=linkDialog.querySelector('[data-rich-link-text]').value.trim(),href=safeEditorHref(linkDialog.querySelector('[data-rich-link-href]').value.trim()),newTab=linkDialog.querySelector('[data-rich-link-new]').checked,error=linkDialog.querySelector('[data-rich-link-error]');
    if(!text||!href){error.textContent='Nhập chữ hiển thị và đường dẫn http(s) hoặc đường dẫn nội bộ.';return;}
    const existing=editingLink;editingLink=null;linkDialog.close();focusAtSelection();const selection=document.getSelection();
    if(canEditExistingLink(existing,root)){existing.href=href;if(existing.textContent!==text)existing.textContent=text;if(newTab){existing.target='_blank';existing.rel='noopener noreferrer';}else{existing.removeAttribute('target');existing.removeAttribute('rel');}const next=document.createRange();next.selectNodeContents(existing);next.collapse(false);selection.removeAllRanges();selection.addRange(next);}
    else if(selection?.isCollapsed){const anchor=document.createElement('a');anchor.href=href;anchor.textContent=text;if(newTab){anchor.target='_blank';anchor.rel='noopener noreferrer';}selection.getRangeAt(0).insertNode(anchor);selection.collapseToEnd();}
    else{command('createLink',href);const anchor=(selection.anchorNode.nodeType===Node.ELEMENT_NODE?selection.anchorNode:selection.anchorNode.parentElement)?.closest?.('a');if(anchor){if(anchor.textContent!==text)anchor.textContent=text;if(newTab){anchor.target='_blank';anchor.rel='noopener noreferrer';}else{anchor.removeAttribute('target');anchor.removeAttribute('rel');}}}
    saveRange();sync();
  });
  linkDialog.querySelector('[data-rich-unlink]').addEventListener('click',()=>{const existing=editingLink;editingLink=null;if(canEditExistingLink(existing,root)){linkDialog.close();const text=document.createTextNode(existing.textContent||'');existing.replaceWith(text);const selection=document.getSelection(),next=document.createRange();next.setStartAfter(text);next.collapse(true);selection.removeAllRanges();selection.addRange(next);saveRange();sync();}else{linkDialog.close();exec('unlink');}});

  const selectLink=anchor=>{root.focus();const range=document.createRange();range.selectNodeContents(anchor);const selection=document.getSelection();selection.removeAllRanges();selection.addRange(range);saveRange();};
  const destroyPopover=bindLinkPopover(root,container,{onEdit:anchor=>{selectLink(anchor);toolbar.querySelector('[data-rich-link]').click();},onRemove:anchor=>{selectLink(anchor);exec('unlink');}});

  const imageFile=imageDialog.querySelector('[data-rich-image-upload]');
  const imageUrl=imageDialog.querySelector('[data-rich-image-url]');
  const imageAlt=imageDialog.querySelector('[data-rich-image-alt]');
  const imageCaption=imageDialog.querySelector('[data-rich-image-caption]');
  const imageStatus=imageDialog.querySelector('[data-rich-image-error]');
  const imageInsert=imageDialog.querySelector('[data-rich-image-insert]');
  const applyLink=linkDialog.querySelector('[data-rich-link-apply]');
  for(const [dialog,button] of [[linkDialog,applyLink],[imageDialog,imageInsert]]){
    dialog.addEventListener('keydown',event=>{
      if(event.key==='Enter' && event.target.matches('input:not([type=file]):not([type=checkbox])')){
        event.preventDefault();
        button.click();
      }
    });
  }
  linkDialog.querySelector('[data-rich-link-close]').onclick=()=>linkDialog.close();
  toolbar.querySelector('[data-rich-image]').onclick=()=>{
    saveRange();
    imageFile.value=imageUrl.value=imageAlt.value=imageCaption.value=imageStatus.textContent='';
    imageStatus.classList.remove('error');
    imageDialog.showModal();
  };
  imageDialog.querySelector('[data-rich-image-close]').onclick=()=>imageDialog.close();
  imageDialog.addEventListener('close',()=>{uploadTicket++;onBusy(false);imageInsert.disabled=false;});
  imageFile.onchange=()=>{if(imageFile.files.length)imageUrl.value='';};
  imageUrl.oninput=()=>{if(imageUrl.value)imageFile.value='';};
  imageInsert.onclick=async()=>{
    const alt=imageAlt.value.trim(),caption=imageCaption.value.trim(),file=imageFile.files[0];
    let src=safeEditorImage(imageUrl.value.trim());
    const error=message=>{imageStatus.textContent=message;imageStatus.classList.add('error');};
    if(!alt){error('Nhập mô tả ảnh.');imageAlt.focus();return;}
    if(!file&&!src){error('Chọn tệp ảnh hoặc nhập đường dẫn ảnh hợp lệ.');return;}
    const ticket=++uploadTicket;
    if(file){
      imageStatus.textContent='Đang tải ảnh…';
      imageStatus.classList.remove('error');
      imageInsert.disabled=true;
      onBusy(true);
      try {src=await uploadFile(file);}
      catch(problem){if(active && ticket===uploadTicket)error(problem.message);return;}
      finally{if(active && ticket===uploadTicket){onBusy(false);imageInsert.disabled=false;}}
      if(!active || ticket!==uploadTicket)return;
    }
    imageDialog.close();
    focusAtSelection();
    const selection=document.getSelection();
    let block=selection.anchorNode?.nodeType===Node.ELEMENT_NODE?selection.anchorNode:selection.anchorNode?.parentElement;
    while(block&&block!==root&&block.parentElement!==root)block=block.parentElement;
    const figure=imageFigure({src,alt,caption});
    const paragraph=document.createElement('p');
    paragraph.append(document.createElement('br'));
    if(block&&block!==root)block.after(figure,paragraph);
    else root.append(figure,paragraph);
    const next=document.createRange();
    next.selectNodeContents(paragraph);
    next.collapse(true);
    selection.removeAllRanges();
    selection.addRange(next);
    saveRange();
    sync();
  };
  root.addEventListener('click',event=>{
    const remove=event.target.closest('[data-remove-image]');
    if(!remove)return;
    remove.closest('figure').remove();
    savedRange=null;
    focusAtSelection();
    sync();
  });

  return{
    getValue:()=>readDocument(root),
    focus:()=>root.focus(),
    destroy(){destroyPopover();active=false;uploadTicket++;document.removeEventListener('selectionchange',updateToolbar);container.replaceChildren();},
  };
}
