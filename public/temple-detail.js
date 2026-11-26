import { renderTempleCover } from './temple-cover.js';
import { escapeHTML as E, renderTempleGuide } from './temple-guide.js';
import { renderCommentSection } from './temple-post.js';
import { renderTempleStays } from './temple-stays.js';

const factLabels = {abbot:'Trụ trì',area:'Diện tích',founded:'Năm thành lập',hours:'Giờ mở cửa',aliases:'Tên thường gọi',verified:'Ngày xác minh'};
const tabs = {overview:'Giới thiệu',events:'Sự kiện',posts:'Bài viết',photos:'Hình ảnh'};
const link = (url,label) => url ? '<a class="text-link" target="_blank" rel="noopener noreferrer" href="'+E(url)+'">'+E(label)+'</a>' : '';

export function renderTempleOverview(temple, guide, stays=[], photos=[], comments=[]) {
  const {inline,sidebar} = renderTempleStays(temple,stays);
  const facts = Object.entries({abbot:temple.abbot||'Chưa xác minh',area:temple.area,founded:temple.founded,hours:temple.hours||'Chưa cập nhật',aliases:temple.aliases,verified:temple.verified})
    .filter(([,value])=>value)
    .map(([field,value])=>'<dt>'+E(factLabels[field])+'</dt><dd>'+E(value)+(!guide&&field==='area'&&temple.areaSource?' <span class="fact-source">'+link(temple.areaSource,'Xem nguồn')+'</span>':'')+'</dd>').join('');
  const introduction = guide ? (inline ? renderTempleGuide(temple,inline,photos) : guide) : '<section class="card"><h3>Giới thiệu</h3>'+(temple.description?'<p class="prose">'+E(temple.description)+'</p>':'<p class="muted">Chưa cập nhật giới thiệu.</p>')+(temple.features?'<h3 style="margin-top:15px">Đặc điểm</h3><p class="prose">'+E(temple.features)+'</p>':'')+inline+'</section>';
  const basicInfo = '<section class="card facts"><h3>Thông tin cơ bản</h3><dl>'+facts+'</dl>'+(guide?'':'<div class="actions">'+link(temple.source,'Nguồn thông tin')+'</div>')+
    '<button type="button" class="quiet" id="suggest">Góp ý chỉnh sửa</button></section>';
  const discussion = comments.filter(comment=>comment.kind==='temples' && comment.target===temple.id);
  return '<div class="info-grid'+(guide?' guide-layout':'')+'">'+introduction+
    (sidebar?'<div class="overview-sidebar">'+basicInfo+sidebar+'</div>':basicInfo)+'</div>'+
    renderCommentSection('gioi-thieu-binh-luan',temple.id,discussion);
}

export function renderTempleDetail({temple, cover, overview, nextEvent, returnURL='/danh-sach', fallbackPosts=''}) {
  const {name, address, ward, province, lat, lng} = temple;
  const locality = [ward,province].filter(Boolean).join(', ');
  const destination = Number.isFinite(lat) && Number.isFinite(lng) ? lat+','+lng : [name,address || ward,province].filter(Boolean).join(', ');
  const directions = 'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(destination);
  const backLabel = returnURL.startsWith('/danh-sach') ? 'Quay lại danh sách chùa' : 'Quay lại bản đồ';
  const buttons = Object.entries(tabs).map(([key,label])=>'<button type="button" data-pane="'+key+'" aria-pressed="'+(key==='overview')+'"'+(key==='overview'?' class="active"':'')+'>'+label+'</button>').join('');
  return '<article class="detail"><a class="crumb text-link" href="'+E(returnURL)+'">'+backLabel+'</a>'+renderTempleCover(cover)+
    '<div class="detail-title"><div><div class="region">'+E(locality)+'</div><h1>'+E(name)+'</h1>'+(address?'<p>'+E(address)+'</p>':'')+'</div><a class="btn primary" target="_blank" rel="noopener noreferrer" href="'+E(directions)+'">Chỉ đường</a></div>'+
    '<div id="next-event">'+nextEvent+'</div><nav class="tabs" aria-label="Nội dung của chùa">'+buttons+'</nav><div id="pane">'+overview+'</div>'+
    (fallbackPosts?'<noscript><section id="bai-viet">'+fallbackPosts+'</section></noscript>':'')+'</article>';
}
