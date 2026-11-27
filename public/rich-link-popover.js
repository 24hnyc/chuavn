export function bindLinkPopover(root,container,{onEdit,onRemove}){
 const panel=document.createElement('div');panel.className='rich-link-popover';panel.hidden=true;panel.setAttribute('role','group');panel.setAttribute('aria-label','Thao tác liên kết');
 const url=document.createElement('a');url.target='_blank';url.rel='noopener noreferrer';
 const edit=document.createElement('button');edit.type='button';edit.textContent='Sửa';edit.setAttribute('aria-label','Sửa liên kết');
 const remove=document.createElement('button');remove.type='button';remove.textContent='Bỏ liên kết';panel.append(url,edit,remove);container.append(panel);
 let current=null,timer;
 const hide=()=>{panel.hidden=true;current=null;};
 const show=anchor=>{if(!anchor||!root.contains(anchor))return;clearTimeout(timer);current=anchor;url.textContent=anchor.getAttribute('href')||'';url.href=anchor.href;panel.hidden=false;const rect=anchor.getBoundingClientRect();panel.style.left=Math.max(8,Math.min(rect.left,window.innerWidth-panel.offsetWidth-8))+'px';panel.style.top=Math.max(8,Math.min(rect.bottom+8,window.innerHeight-panel.offsetHeight-8))+'px';};
 const leave=event=>{if(panel.contains(event.relatedTarget)||current?.contains(event.relatedTarget))return;timer=setTimeout(hide,220);};
 root.addEventListener('mouseover',event=>{const anchor=event.target.closest('a');if(anchor)show(anchor);});root.addEventListener('mouseout',leave);
 root.addEventListener('click',event=>{const anchor=event.target.closest('a');if(anchor){event.preventDefault();show(anchor);}});
 root.addEventListener('keyup',()=>{const node=document.getSelection()?.anchorNode;const anchor=(node?.nodeType===Node.ELEMENT_NODE?node:node?.parentElement)?.closest('a');if(anchor)show(anchor);else hide();});
 panel.addEventListener('mouseenter',()=>clearTimeout(timer));panel.addEventListener('mouseleave',leave);
 edit.onclick=()=>{const anchor=current;hide();if(anchor?.isConnected)onEdit(anchor);};remove.onclick=()=>{const anchor=current;hide();if(anchor?.isConnected)onRemove(anchor);};
 panel.addEventListener('keydown',event=>{if(event.key==='Escape'){hide();root.focus();}});
 return()=>{clearTimeout(timer);panel.remove();};
}
