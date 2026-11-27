// The stored model uses flat lists. Flatten nested clipboard lists in source order,
// preserving each item's inline formatting and every boundary around nested lists.
export function flattenNestedLists(root){
 const meaningful=node=>Boolean(node.textContent?.trim()||node.querySelector?.('img,.rich-upload-pending,br'));
 const flatten=list=>{
  const output=[];let group=null;
  const add=item=>{if(!group){group=list.cloneNode(false);output.push(group);}group.append(item);};
  for(const item of [...list.children]){
   if(item.tagName!=='LI')continue;
   if(!item.querySelector('ul,ol')){add(item);continue;}
   let first=true,nested;
   while((nested=item.querySelector('ul,ol'))){
    const range=document.createRange();range.selectNodeContents(item);range.setEndBefore(nested);const before=range.extractContents();
    if(meaningful(before)){const part=document.createElement('li');if(first&&item.dataset.blockId)part.dataset.blockId=item.dataset.blockId;if(item.style.textAlign)part.style.textAlign=item.style.textAlign;part.append(before);add(part);first=false;}
    nested.remove();output.push(...flatten(nested));group=null;
   }
   if(meaningful(item)){if(!first)delete item.dataset.blockId;add(item);}
  }
  return output;
 };
 for(const list of [...root.children])if(['UL','OL'].includes(list.tagName)&&list.querySelector('li ul,li ol'))list.replaceWith(...flatten(list));
}
