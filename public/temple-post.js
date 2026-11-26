import {escapeHTML as h} from './temple-guide.js';

export const postPath=(templeId,postId)=>'/chua/'+encodeURIComponent(templeId)+'/bai-viet/'+encodeURIComponent(postId);
export const isHistorical=post=>post.category==='Phát biểu của trụ trì';
const formatDate=new Intl.DateTimeFormat('vi-VN',{dateStyle:'medium',timeZone:'Asia/Ho_Chi_Minh'});

export function sortPosts(posts) {
  return posts.slice().sort((a,b)=>(b.date||b.created||'').localeCompare(a.date||a.created||''));
}
export function excerpt(post,max=175) {
  const text=post.body.trim().replace(/^#{1,3}\s+/gm,'').replace(/\*\*/g,'').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/\s+/g,' ');
  if(text.length<=max) return text;
  const cutoff=text.lastIndexOf(' ',max);
  return text.slice(0,cutoff>0?cutoff:max).trimEnd()+'…';
}
function metadata(post) {
  const date=post.date || post.created?.slice(0,10);
  const dateLabel=date && Number.isFinite(Date.parse(date))
    ? (isHistorical(post)?'Tư liệu ngày ':'')+'<time datetime="'+h(date)+'">'+h(formatDate.format(Date.parse(date)))+'</time>' : '';
  return [h(post.category),dateLabel,h(post.speaker)].filter(Boolean).join(' <span aria-hidden="true">·</span> ');
}
function externalLink(url,label) {
  return url?'<a class="text-link" href="'+h(url)+'" target="_blank" rel="noopener noreferrer">'+h(label)+'</a>':'';
}
export function renderPostCards(temple,posts,comments=[]) {
  const cards=sortPosts(posts).map(post=>{
    const href=postPath(temple.id,post.id);
    const count=comments.filter(item=>item.kind==='posts' && item.target===post.id).length;
    return '<article class="post-card'+(post.image?'':' post-text-only')+'">'+
      (post.image?'<a class="post-image-link" href="'+href+'" tabindex="-1" aria-hidden="true"><img class="post-cover" loading="lazy" src="'+h(post.image)+'" alt="'+h(post.title)+'"></a>':'')+
      '<div class="post-copy"><p class="tag post-meta">'+metadata(post)+'</p><h3><a href="'+href+'">'+h(post.title)+'</a></h3><p class="post-excerpt">'+h(excerpt(post))+'</p>'+
      '<div class="post-actions"><a href="'+href+'" class="btn quiet" aria-label="'+h('Đọc bài '+post.title)+'">Đọc bài</a>'+(count?'<span class="tag">'+count+' bình luận</span>':'')+'</div></div></article>';
  }).join('');
  return '<h2 class="pane-title">Bài viết và tư liệu</h2>'+(cards?'<div class="post-grid">'+cards+'</div>':'<p class="muted">Chùa chưa có bài viết.</p>');
}
export function renderCommentSection(anchor,target,comments) {
  const replies=new Map();
  for(const comment of comments) {
    if(!comment.parentId) continue;
    if(!replies.has(comment.parentId)) replies.set(comment.parentId,[]);
    replies.get(comment.parentId).push(comment);
  }
  const content=c=>'<h3>'+h(c.author)+'</h3><p class="prose">'+h(c.text)+'</p>';
  const discussion=comments.filter(c=>!c.parentId).map(c=>{
    const responses=replies.get(c.id);
    return '<li>'+content(c)+'<button type="button" class="text-link story-reply" data-reply-to="'+h(c.id)+'" hidden>Trả lời</button>'+
      (responses?'<ul class="story-comment-replies">'+responses.map(reply=>'<li>'+content(reply)+'</li>').join('')+'</ul>':'')+'</li>';
  }).join('');
  return '<section class="card story-comments" id="'+h(anchor)+'"><h2>Bình luận</h2>'+
    (discussion?'<ul class="story-comment-list">'+discussion+'</ul>':'<p class="muted">Chưa có bình luận.</p>')+
    '<div class="story-comment-entry" data-comment-target="'+h(target)+'"><noscript><p>Bật JavaScript để gửi bình luận.</p></noscript></div></section>';
}
export function renderPostArticle(temple,post,{related,photo,comments}) {
  const templeUrl='/chua/'+encodeURIComponent(temple.id);
  const body=post.body.trim().split(/\r?\n\s*\r?\n/).map(block=>{
    const trimmed=block.trim();
    if(trimmed.startsWith('## ')) return '<h2>'+h(trimmed.slice(3).trim())+'</h2>';
    if(trimmed.startsWith('### ')) return '<h3>'+h(trimmed.slice(4).trim())+'</h3>';
    return '<p>'+h(block)+'</p>';
  }).join('');
  const cover=post.image?'<figure class="story-cover"><img src="'+h(post.image)+'" alt="'+h(photo?.title||'')+'">'+
    (photo?'<figcaption>'+[h(photo.title),externalLink(photo.source,photo.credit)].filter(Boolean).join(' · ')+'</figcaption>':'')+'</figure>':'';
  const more=sortPosts(related).slice(0,3).map(item=>'<li><a class="text-link" href="'+postPath(temple.id,item.id)+'">'+h(item.title)+'</a></li>').join('');
  return '<div class="detail story-page"><nav class="crumb story-crumb" aria-label="Đường dẫn"><a class="text-link" href="'+templeUrl+'">'+h(temple.name)+'</a><span aria-hidden="true"> · </span><a class="text-link" href="'+templeUrl+'#bai-viet">Bài viết và tư liệu</a></nav>'+
    '<article class="card story-article"><header><p class="tag post-meta">'+metadata(post)+'</p><h1>'+h(post.title)+'</h1></header>'+cover+
    '<div class="story-body">'+body+'</div>'+(post.source?'<details class="guide-references"><summary>Nguồn tham khảo</summary><p>'+externalLink(post.source,'Mở nguồn bài viết')+'</p></details>':'')+'</article>'+
    (more?'<section class="card story-related"><h2>Bài viết khác về '+h(temple.name)+'</h2><ul>'+more+'</ul></section>':'')+
    renderCommentSection('binh-luan',post.id,comments)+'</div>';
}
