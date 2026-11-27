import {dataImageToFile,safeEditorHref,safeEditorImage} from './rich-editor-model.js';

// Build fresh nodes: clipboard styles, event handlers and foreign HTML never enter the editor.
export function cleanClipboard(html,text){
 const fragment=document.createDocumentFragment(),images=[];
 if(!html){text.split(/\r?\n/).forEach(line=>{const p=document.createElement('p');p.textContent=line;if(!line)p.append(document.createElement('br'));fragment.append(p);});return{fragment,images};}
 const source=new DOMParser().parseFromString(html,'text/html');
 const visit=(node,parent)=>{
  if(node.nodeType===Node.TEXT_NODE){parent.append(document.createTextNode(node.textContent));return;}
  if(node.nodeType!==Node.ELEMENT_NODE||['SCRIPT','STYLE','META','LINK','NOSCRIPT','IFRAME','OBJECT'].includes(node.tagName))return;
  if(node.tagName==='IMG'){
   const src=node.getAttribute('src')||'';if(!src.startsWith('data:'))return;
   const marker=document.createElement('span');marker.contentEditable='false';marker.className='rich-upload-pending';marker.textContent='Đang tải ảnh dán…';parent.append(marker);images.push({marker,src,alt:node.getAttribute('alt')||''});return;
  }
  const tags={P:'p',DIV:'p',H1:'h2',H2:'h2',H3:'h3',H4:'h4',BLOCKQUOTE:'blockquote',STRONG:'strong',B:'strong',EM:'em',I:'em',U:'u',BR:'br',LI:'li',UL:'ul',OL:'ol',A:'a'};
  let tag=tags[node.tagName];if(node.tagName==='B'&&node.style.fontWeight==='normal')tag=null;
  const out=tag?document.createElement(tag):parent;
  if(tag==='ul'||tag==='ol'){out.dataset.listStyle=tag==='ol'?'decimal':node.style.listStyleType==='square'?'square':'disc';out.className='rich-list rich-list-'+out.dataset.listStyle;}
  if(tag==='a'){const href=safeEditorHref(node.getAttribute('href'));if(href)out.setAttribute('href',href);}
  if(tag)parent.append(out);
  let content=out;
  const styles=[['strong',node.style.fontWeight==='bold'||Number(node.style.fontWeight)>=600],
    ['em',node.style.fontStyle==='italic'],['u',node.style.textDecorationLine.includes('underline')]];
  for (const [mark, enabled] of styles) {
    if (!enabled || mark===tag) continue;
    const wrapper=document.createElement(mark);
    content.append(wrapper);
    content=wrapper;
  }
  for(const child of node.childNodes)visit(child,content);
 };
 for(const node of source.body.childNodes)visit(node,fragment);
 return{fragment,images};
}

export async function uploadClipboardImages(images,onImageUpload,isActive,onError){
 for(const item of images){
  try{const file=dataImageToFile(item.src);const url=await onImageUpload(file);if(!isActive()||!item.marker.isConnected)continue;if(!safeEditorImage(url))throw Error('Đường dẫn ảnh tải lên không hợp lệ.');
   const figure=document.createElement('figure');figure.contentEditable='false';const image=document.createElement('img');image.src=url;image.alt=item.alt||'Ảnh trong bài viết';figure.append(image);const root=item.marker.closest('.rich-canvas');let block=item.marker;while(block.parentElement&&block.parentElement!==root)block=block.parentElement;if(root&&block.parentElement===root){const tail=document.createRange();tail.selectNodeContents(block);tail.setStartAfter(item.marker);const rest=tail.extractContents(),paragraph=['UL','OL'].includes(block.tagName)?block.cloneNode(false):document.createElement('p');delete paragraph.dataset.blockId;paragraph.append(rest);item.marker.remove();block.after(figure);if(paragraph.textContent?.trim()||paragraph.querySelector('img'))figure.after(paragraph);}else item.marker.replaceWith(figure);
  }catch(error){if(isActive()&&item.marker.isConnected){item.marker.remove();onError(error.message);}}
 }
}
