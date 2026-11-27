
import {escapeHTML as E} from './html.js';
import {featuredImage,renderPhotoCredit as credit,selectTempleCover,templeThumbnailUrl} from './temple-cover.js';
import {startOf,endOf,eventStatus,eventDate,eventClock,renderNextTempleEvent} from './temple-events.js';
import {commentEmailLimits,commentEmailText} from './comment-email.js';
import {readCommentGuest,rememberCommentGuest} from './comment-guest.js';
import {renderSourceLink as link} from './source-links.js';
import {scriptureTraditions} from './scripture-traditions.js';
import {informationCategories,informationSlug} from './information-categories.js';

const app = document.querySelector('#app');
const modal = document.querySelector('#modal');
const modalBody = document.querySelector('#modal-body');
const f12Monk = document.querySelector('#f12-monk');
window.addEventListener('keydown', event => {
  if (event.key !== 'F12' || !f12Monk) return;
  event.preventDefault();
  if (!f12Monk.open) f12Monk.showModal();
}, { capture: true });

const query = new URLSearchParams(location.search);
const path = location.pathname.replace(/\/$/,'') || '/';
const legalPage = path==='/dieu-khoan' || path==='/chinh-sach';
const scripturePage = path==='/kinh-phat' || path.startsWith('/kinh-phat/');
const informationPage = path==='/thong-tin' || path.startsWith('/thong-tin/');
const articlePage = /^\/chua\/[a-z0-9-]+\/bai-viet\/[a-z0-9-]+$/.test(path);
const templePath = id => '/chua/'+encodeURIComponent(id);
const muted = value => '<p class="empty">'+E(value)+'</p>';
const fold = value => String(value??'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d');
const visibilityLabels={draft:'Bản nháp',published:'Công khai',archived:'Đã ẩn'};
const reviewLabels={pending:'Chờ duyệt',approved:'Đã duyệt',rejected:'Từ chối'};
const fieldNames = {
  name:'Tên chùa',province:'Tỉnh/thành',wardCode:'Xã/phường',address:'Địa chỉ',aliases:'Tên thường gọi',lat:'Vĩ độ',lng:'Kinh độ',description:'Giới thiệu',founded:'Năm thành lập',hours:'Giờ mở cửa',source:'URL nguồn thông tin',abbot:'Trụ trì',area:'Diện tích',features:'Đặc điểm',verified:'Ngày xác minh',
  areaSource:'URL nguồn diện tích',
  timeNote:'Ghi chú giờ tổ chức',image:'Đường dẫn ảnh bìa',
  tradition:'Truyền thống',collection:'Bộ kinh hoặc thể loại',code:'Mã kinh',translator:'Dịch giả',summary:'Tóm tắt',
  author:'Tác giả',sources:'Nguồn tham khảo (mỗi URL một dòng)',
  temple:'Chùa',title:'Tiêu đề',body:'Nội dung',start:'Bắt đầu',end:'Kết thúc',allDay:'Chỉ có ngày',lunar:'Ngày âm lịch',venue:'Địa điểm',category:'Loại bài viết',speaker:'Người phát biểu',date:'Ngày đăng hoặc phát biểu',url:'URL ảnh HTTPS',credit:'Tác giả ảnh',license:'URL giấy phép',cover:'Dùng làm ảnh đại diện'
};
const fields = {
  temples:['name','province','wardCode','address','aliases','abbot','area','areaSource','founded','hours','lat','lng','description','features','source','verified'],
  events:['temple','title','allDay','start','end','timeNote','lunar','venue','body','source'],
  posts:['temple','title','category','speaker','date','image','body','source'],
  scriptures:['title','tradition','collection','code','translator','image','summary','body','source'],
  information:['title','category','author','image','summary','body','sources'],
  photos:['temple','title','url','credit','source','license','cover'],
  stays:['temple','title','stayAddress','lat','lng','stayOrder','affiliateUrl']
};
async function api(url,data) {
  const options = data === undefined ? {} : {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)};
  const response = await fetch('/api/'+url,options);
  const payload = await response.json();
  if (!response.ok) throw Error(payload.error || 'Không thể xử lý yêu cầu.');
  return payload;
}
function openModal(title,body) {
  document.querySelector('#modal-title').textContent = title;
  modalBody.innerHTML = body;
  if (!modal.open) modal.showModal();
}
function bindForm(form,submit) {
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    const status = form.querySelector('.feedback');
    button.disabled = true;
    status.classList.remove('error');
    status.textContent = 'Đang lưu…';
    try { await submit(Object.fromEntries(new FormData(form)),status); }
    catch (error) { status.classList.add('error'); status.textContent = error.message; }
    finally { button.disabled = false; }
  });
}
const submit = label => '<button class="primary" type="submit">'+E(label)+'</button><p class="feedback" role="status"></p>';
function input(name,value='',type='text',required=false,label=fieldNames[name]) {
  return '<label class="field">'+E(label)+'<input name="'+E(name)+'" type="'+type+'" value="'+E(value)+'" '+(required?'required':'')+'></label>';
}
const textarea = (name,label,value='',required=false) => '<label class="field span">'+E(label)+'<textarea name="'+name+'" '+(required?'required':'')+'>'+E(value)+'</textarea></label>';
const options = (values,selected) => values.map(([v,label])=>'<option value="'+E(v)+'" '+(v===selected?'selected':'')+'>'+E(label)+'</option>').join('');
const dropdown = (name,label,values,value) => '<label class="field">'+E(label)+'<select name="'+name+'" required>'+options(values,value)+'</select></label>';
async function readImageUpload(file) {
  if(file.size>4*1024*1024) throw Error('Chọn ảnh tối đa 4 MB.');
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result.split(',')[1]);
    reader.onerror=()=>reject(Error('Không đọc được tệp ảnh.'));
    reader.readAsDataURL(file);
  });
}
async function uploadInformationImage(file) {
  return (await api('admin/information/image',{name:file.name,upload:await readImageUpload(file)})).url;
}

function bindInformationCover(panel, onBusy) {
  const value=panel.querySelector('[name=image]');
  const preview=panel.querySelector('img');
  const upload=panel.querySelector('input[type=file]');
  const uploadButton=panel.querySelector('[data-cover-upload]');
  const libraryButton=panel.querySelector('[data-cover-library]');
  const remove=panel.querySelector('[data-cover-remove]');
  const status=panel.querySelector('[data-cover-status]');
  const library=panel.querySelector('dialog');
  const search=library.querySelector('input[type=search]');
  const choices=library.querySelector('[data-cover-choices]');
  const result=library.querySelector('[data-cover-results]');
  const more=library.querySelector('[data-cover-more]');
  let items=[];
  let limit=36;

  function select(url) {
    value.value=url;
    preview.hidden=remove.hidden=!url;
    if(url) preview.src=url;
    else preview.removeAttribute('src');
  }

  function drawLibrary() {
    const query=fold(search.value.trim());
    const matches=items.filter(item=>fold(item.name+' '+item.url).includes(query));
    choices.replaceChildren(...matches.slice(0,limit).map(item=>{
      const button=document.createElement('button');
      button.type='button';
      button.className='photo-button';
      const image=document.createElement('img');
      image.src=item.url;
      image.alt='';
      image.loading='lazy';
      const label=document.createElement('span');
      label.textContent=item.name;
      button.append(image,label);
      if(item.url===value.value) button.setAttribute('aria-current','true');
      button.onclick=()=>{select(item.url);library.close();};
      return button;
    }));
    result.textContent=matches.length?matches.length+' ảnh':'Không tìm thấy ảnh phù hợp.';
    more.hidden=matches.length<=limit;
  }

  select(value.value);
  uploadButton.onclick=()=>upload.click();
  upload.onchange=async ()=>{
    const file=upload.files[0];
    if(!file)return;
    uploadButton.disabled=libraryButton.disabled=remove.disabled=true;
    onBusy(true);
    status.classList.remove('error');
    status.textContent='Đang tải ảnh…';
    try {
      const url=await uploadInformationImage(file);
      if(panel.isConnected){
        select(url);
        status.textContent='Đã chọn ảnh bìa.';
      }
    } catch(error) {
      status.classList.add('error');
      status.textContent=error.message;
    } finally {
      upload.value='';
      uploadButton.disabled=libraryButton.disabled=remove.disabled=false;
      onBusy(false);
    }
  };
  remove.onclick=()=>{select('');status.textContent='';};
  libraryButton.onclick=async ()=>{
    search.value='';
    limit=36;
    choices.replaceChildren();
    more.hidden=true;
    result.textContent='Đang tải thư viện…';
    search.disabled=true;
    library.showModal();
    try {
      items=await api('admin/information/media');
      if(library.open) drawLibrary();
    } catch(error) {
      result.textContent=error.message;
    } finally {
      search.disabled=false;
      if(library.open) search.focus();
    }
  };
  search.oninput=()=>{limit=36;drawLibrary();};
  more.onclick=()=>{limit+=36;drawLibrary();};
  library.querySelector('[data-cover-close]').onclick=()=>library.close();
  library.addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target===search)event.preventDefault();});
}
const localityLabel = temple => [temple.ward,temple.province].filter(Boolean).join(', ');

function bindWardSelect(province, ward, emptyLabel, loadInitial = false) {
  let request = 0;
  async function refresh(keepSelection) {
    const version = ++request;
    const selected = keepSelection ? ward.value : '';
    if (!keepSelection) ward.replaceChildren(new Option(emptyLabel, ''));
    ward.disabled = !province.value;
    if (!province.value) return;
    if (!selected) ward.options[0].text = 'Đang tải xã/phường…';
    try {
      const { wards } = await api('wards?'+new URLSearchParams({ province: province.value }));
      if (version !== request) return;
      ward.replaceChildren(new Option(emptyLabel, ''), ...wards.map(({ code, name }) => new Option(name, code)));
      if (wards.some(({ code }) => code === selected)) ward.value = selected;
    } catch {
      if (version === request) ward.options[0].text = 'Chưa tải được xã/phường';
    }
  }
  province.addEventListener('change', () => refresh(false));
  if (loadInitial) refresh(true);
}

const filters = query.toString();
const usedBack = sessionStorage.getItem('pagoda-back') || '/danh-sach';
const guestSessionKey = 'pagoda-guest-until';
const returnURL = /^\/(?:danh-sach)?(?:\?|$)/.test(usedBack) ? usedBack : '/danh-sach';
let identity;

function bindSearchSuggestions(form) {
  const field = form.elements.q;
  const province = form.elements.province;
  const ward = form.elements.ward;
  const panel = form.querySelector('#search-suggestions');
  const status = form.querySelector('#search-suggestion-status');
  let timer;
  let requestVersion = 0;

  function fitSuggestions() {
    if (panel.hidden) return;
    const rect = field.getBoundingClientRect();
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop ?? 0;
    const above = rect.top - top - 12;
    const below = top + (viewport?.height ?? window.innerHeight) - rect.bottom - 12;
    const desiredHeight = Math.min(panel.scrollHeight, 272);
    const opensAbove = below < desiredHeight && above > below;
    panel.classList.toggle('opens-above', opensAbove);
    panel.style.setProperty('--suggestion-height', Math.max(0, Math.floor(opensAbove ? above : below))+'px');
  }

  function render(items, fallback = false) {
    panel.hidden = !items.length;
    panel.innerHTML = items.length
      ? (fallback ? '<p>Có phải bạn muốn tìm?</p>' : '')+'<ul>'+items.map(item=> {
        const address = (item.address || '').split(',').map(part => part.trim()).filter(Boolean);
        const province = fold(item.province).replace(/^(?:tinh|tp\.|thanh pho)\s+/, '');
        if (province && fold(address.at(-1)).replace(/^(?:tinh|tp\.|thanh pho)\s+/, '') === province) address.pop();
        const place = item.ward ? localityLabel(item) : [item.province, address.join(', ')].filter(Boolean).join(' · ');
        return '<li><a href="'+templePath(item.id)+'"><strong>'+E(item.name)+'</strong>'+(place ? '<small>'+E(place)+'</small>' : '')+'</a></li>';
      }).join('')+'</ul>'
      : '';
    status.textContent = items.length ? items.length+' gợi ý chùa' : '';
    fitSuggestions();
  }

  function close() {
    clearTimeout(timer);
    requestVersion++;
    render([]);
  }

  function update() {
    close();
    const q = field.value.trim();
    if ((q.match(/[\p{L}\p{N}]/gu)?.length ?? 0) < 2) return;
    const version = requestVersion;
    const params = new URLSearchParams({ q, province: province.value, ward: ward.value, suggest: '1' });
    timer = setTimeout(async () => {
      try {
        const { suggestions = [] } = await api('temples?'+params);
        if (version === requestVersion) render(suggestions);
      } catch {
        // The standard search form remains available.
      }
    }, 180);
  }

  field.addEventListener('input', event => { if (!event.isComposing) update(); });
  field.addEventListener('compositionend', update);
  field.addEventListener('focus', () => { if (panel.hidden) update(); else fitSuggestions(); });
  form.addEventListener('focusout', event => {
    if (event.relatedTarget && event.relatedTarget !== field && !panel.contains(event.relatedTarget)) close();
  });
  document.addEventListener('pointerdown', event => {
    if (!field.closest('label').contains(event.target) && !panel.contains(event.target)) close();
  });
  window.addEventListener('resize', fitSuggestions);
  window.addEventListener('scroll', fitSuggestions, { passive: true });
  window.visualViewport?.addEventListener('resize', fitSuggestions);
  window.visualViewport?.addEventListener('scroll', fitSuggestions);
  form.addEventListener('keydown', event => {
    const links = [...panel.querySelectorAll('a')];
    if (event.key === 'Escape') {
      if (!panel.hidden) event.preventDefault();
      if (links.includes(document.activeElement)) field.focus();
      close();
    }
    if (!links.length || ![field, ...links].includes(document.activeElement)) return;
    const index = links.indexOf(document.activeElement);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      links[Math.min(index + 1, links.length - 1)].focus();
    } else if (event.key === 'ArrowUp' && index >= 0) {
      event.preventDefault();
      (links[index - 1] || field).focus();
    }
  });
  province.addEventListener('change', update);
  ward.addEventListener('change', update);
  form.addEventListener('submit', () => { form.action = path === '/' && !field.value.trim() ? '/' : '/danh-sach'; });
  return items => { if (requestVersion === 0) render(items, true); };
}

function bindFeatured(section, temples, recordReturn) {
  const cards = section.querySelector('.featured-cards');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let start = 0;
  let timer;
  const canRotate = () => temples.length > 3 && !motion.matches && !document.hidden &&
    !cards.contains(document.activeElement) && !cards.matches(':hover');
  function render() {
    const visible = Array.from({length: Math.min(3, temples.length)}, (_, i) => temples[(start + i) % temples.length]);
    cards.innerHTML = visible.map(t => `<a class="featured-card" href="${templePath(t.id)}">
      ${t.image ? featuredImage(t.image) : '<span class="featured-placeholder" aria-hidden="true">◇</span>'}
      <span class="featured-copy"><span class="region">${E(localityLabel(t))}</span><strong>${E(t.name)}</strong></span></a>`).join('');
  }
  function schedule() {
    clearTimeout(timer);
    if (!canRotate()) return;
    timer = setTimeout(async () => {
      if (!canRotate()) return;
      await cards.animate([{opacity: 1}, {opacity: .25}], {duration: 160, easing: 'ease-in'}).finished;
      if (canRotate()) {
        start = (start + 3) % temples.length;
        render();
        cards.animate([{opacity: .25, transform: 'translateY(4px)'}, {opacity: 1, transform: 'translateY(0)'}],
          {duration: 280, easing: 'ease-out'});
      }
      schedule();
    }, 8000);
  }
  motion.addEventListener('change', schedule);
  cards.addEventListener('click', event => { if (event.target.closest('a')) recordReturn(); });
  for (const event of ['mouseenter','mouseleave','focusin']) cards.addEventListener(event, schedule);
  cards.addEventListener('focusout', () => queueMicrotask(schedule));
  document.addEventListener('visibilitychange', schedule);
  render();
  schedule();
}

async function directory(data,home,searchForm,results,requestPage) {
  const selected = data.province || '';
  const renderRow = t=>'<a class="row" href="'+templePath(t.id)+'">'+(t.cover?'<img width="69" height="57" loading="lazy" decoding="async" src="'+E(templeThumbnailUrl(t.cover))+'" alt="">':'<span class="placeholder" aria-hidden="true">◇</span>')+'<span><span class="region">'+E(localityLabel(t))+'</span><strong>'+E(t.name)+'</strong>'+(t.address?'<small>'+E(t.address)+'</small>':'')+'</span><span class="row-more" aria-hidden="true">›</span></a>';
  const panel = '<section class="list-panel" aria-label="Kết quả tìm kiếm"><div class="list-head"><span>'+data.total+' ngôi chùa</span><div class="list-links">'+(selected||query.get('q')?'<a class="text-link" href="'+path+'">Xóa bộ lọc</a>':'')+(home?'<a class="text-link" href="/danh-sach'+(filters?'?'+E(filters):'')+'">Mở danh sách</a>':'')+'</div></div><div class="rows"><button class="quiet more-results" id="more-results" type="button" hidden>Xem thêm kết quả</button><p class="empty" id="page-status" role="status" hidden></p></div></section>';
  const featured = data.featured?.length ? '<section class="featured-temples" aria-labelledby="featured-title"><div class="section-head"><h2 id="featured-title">Khám phá ngôi chùa</h2></div><div class="featured-cards"></div></section>' : '';
  results.innerHTML = featured + '<div class="section-head"><h2>'+(home?'Danh sách chùa':'Kết quả tra cứu')+'</h2></div><div class="wide-list">'+panel+'</div>';
  results.setAttribute('aria-busy','false');
  const rowsEl = results.querySelector('.rows');
  const more = rowsEl.querySelector('#more-results');
  const pageStatus = rowsEl.querySelector('#page-status');
  const key = 'pagoda-scroll:'+location.pathname+location.search;
  const historyScroll = JSON.parse(sessionStorage.getItem(key) || 'null');
  let displayed = 0;
  let nextOffset = data.nextOffset;
  function appendRows(items) {
    more.insertAdjacentHTML('beforebegin',items.map(renderRow).join(''));
    displayed += items.length;
    more.hidden = nextOffset === null;
    return items[0];
  }
  async function loadNextPage() {
    pageStatus.hidden = true;
    const page = await requestPage(nextOffset);
    nextOffset = page.nextOffset;
    return appendRows(page.temples);
  }
  if (!data.temples.length) more.insertAdjacentHTML('beforebegin',muted('Không tìm thấy chùa phù hợp. Thử tên chùa hoặc địa danh khác.'));
  if (data.approximate) more.insertAdjacentHTML('beforebegin',muted('Hiển thị kết quả gần đúng với từ khóa bạn nhập.'));
  appendRows(data.temples);
  more.addEventListener('click',async ()=>{
    more.disabled = true;
    more.textContent = 'Đang tải…';
    try {
      const first = await loadNextPage();
      if (first) rowsEl.querySelector('[href="'+templePath(first.id)+'"]').focus();
    } catch {
      pageStatus.textContent = 'Chưa tải được kết quả tiếp theo. Hãy thử lại.';
      pageStatus.hidden = false;
    } finally {
      more.textContent = 'Xem thêm kết quả';
      more.disabled = false;
    }
  });
  if (historyScroll) {
    more.disabled = true;
    try {
      while (nextOffset !== null && displayed < historyScroll.displayed) await loadNextPage();
    } catch {
      pageStatus.textContent = 'Chưa tải được kết quả tiếp theo. Hãy thử lại.';
      pageStatus.hidden = false;
    } finally {
      more.disabled = false;
      requestAnimationFrame(()=>{rowsEl.scrollTop=historyScroll.rows; window.scrollTo(0,historyScroll.page);});
    }
  }
  function recordReturn() {
    sessionStorage.setItem('pagoda-back',location.pathname+location.search);
    sessionStorage.setItem(key,JSON.stringify({rows:rowsEl.scrollTop,page:scrollY,displayed}));
  }
  rowsEl.addEventListener('click',event => { if (event.target.closest('a.row')) recordReturn(); });
  searchForm.querySelector('#search-suggestions').addEventListener('click', event => {
    if (event.target.closest('a')) recordReturn();
  });
  if (featured) bindFeatured(results.querySelector('.featured-temples'), data.featured, recordReturn);
}

const dateFormat = new Intl.DateTimeFormat('vi-VN',{dateStyle:'medium',timeZone:'Asia/Ho_Chi_Minh'});
function renderEvent(event,compact=false,expanded=false) {
  const [year,month,day]=event.start.slice(0,10).split('-');
  const past=endOf(event)<Date.now();
  const body=(event.body?'<p class="prose">'+E(event.body)+'</p>':'')+link(event.source,'Nguồn sự kiện');
  const description=compact && past && body
    ? '<details class="event-description" data-event-id="'+E(event.id)+'"'+(expanded?' open':'')+'><summary>Chi tiết sự kiện</summary><div>'+body+'</div></details>'
    : '<div class="event-description">'+body+'</div>';
  return '<article class="event-card'+(past?' event-past':'')+'"><div class="event-calendar" aria-hidden="true"><span>Tháng '+Number(month)+'</span><strong>'+day+'</strong><span class="event-year">'+year+'</span></div><div class="event-copy"><div class="event-heading"><h3>'+E(event.title)+'</h3><span class="event-status">'+E(eventStatus(event))+'</span></div><dl class="event-meta"><div><dt>Ngày</dt><dd><time datetime="'+E(event.allDay?event.start:event.start+'+07:00')+'">'+E(eventDate(event))+'</time></dd></div><div><dt>Giờ Việt Nam</dt><dd><strong>'+E(eventClock(event))+'</strong>'+(!event.allDay && event.timeNote?' <span class="event-time-note tag">'+E(event.timeNote)+'</span>':'')+'</dd></div>'+(event.lunar?'<div><dt>Âm lịch</dt><dd>'+E(event.lunar)+'</dd></div>':'')+(event.venue?'<div><dt>Địa điểm</dt><dd>'+E(event.venue)+'</dd></div>':'')+'</dl>'+description+'</div></article>';
}
function commentForm(target,kind) {
  const isGuest=!identity?.user;
  const guestFields=isGuest?'<label class="field">Tên hiển thị<input name="name" autocomplete="name" maxlength="80" required></label><label class="field">Email<input name="email" type="email" autocomplete="email" maxlength="254" required></label>':'';
  const remember=isGuest?'<label class="check tag"><input name="remember" type="checkbox" checked> Ghi nhớ tên và email trên trình duyệt này</label><p class="tag">Email được giữ riêng để gửi thông báo khi bình luận được duyệt.</p>':'';
  const replyContext='<div data-reply-context hidden><p aria-live="polite"></p><button type="button" class="text-link story-reply">Hủy trả lời</button></div>';
  target.innerHTML='<form class="stack">'+replyContext+guestFields+textarea('text','Bình luận của bạn','',true)+remember+submit('Gửi bình luận')+'</form>';
  const form=target.querySelector('form');
  const {name,email,text,remember:rememberField}=form.elements;
  const send=form.querySelector('[type="submit"]');
  const context=form.querySelector('[data-reply-context]');
  let replyButton;
  text.maxLength=1800;
  if(isGuest) {
    const guest=readCommentGuest();
    if(guest) {
      name.value=guest.name;
      email.value=guest.email;
    }
    rememberField.addEventListener('change',()=>{
      if(!rememberField.checked) rememberCommentGuest(null);
    });
  }
  function setReply(button) {
    replyButton=button;
    context.hidden=!button;
    context.querySelector('p').textContent=button?'Đang trả lời '+button.closest('li').querySelector('h3').textContent:'';
    send.textContent=button?'Gửi trả lời':'Gửi bình luận';
  }
  for(const button of target.closest('.story-comments').querySelectorAll('[data-reply-to]')) {
    button.hidden=false;
    button.addEventListener('click',()=>{
      if(send.disabled) return;
      setReply(button);
      text.focus();
    });
  }
  context.querySelector('button').addEventListener('click',()=>{
    if(send.disabled) return;
    const previous=replyButton;
    setReply();
    previous?.focus();
  });
  bindForm(form,async ({remember:saveGuest,...payload},status)=>{
    const replying=Boolean(replyButton);
    await api('comments',{...payload,kind,target:target.dataset.commentTarget,parentId:replyButton?.dataset.replyTo});
    if(isGuest) {
      const keepDetails=Boolean(saveGuest) && rememberField.checked;
      rememberCommentGuest(keepDetails?payload:null);
      if(!keepDetails) name.value=email.value='';
    }
    status.textContent='Đã gửi bình luận và đang chờ duyệt.';
    if(replying) status.textContent='Đã gửi trả lời và đang chờ duyệt.';
    text.value='';
    setReply();
  });
}
async function detail(data) {
  const [{renderTempleGuide,getTempleGuideMeta},{renderPostCards,renderCommentSection},{renderTempleDetail,renderTempleOverview}] =
    await Promise.all([import('./temple-guide-renderer.js'),import('./temple-post.js'),import('./temple-detail.js')]);
  const {temple:t,events,posts,photos,stays,comments}=data;
  const cover=selectTempleCover(photos);
  const guide=renderTempleGuide(t,'',photos,data.guide);
  const guideMeta=guide?getTempleGuideMeta(t,data.guide):null;
  document.title=(guideMeta?guideMeta.title:t.name)+' | Chùa Việt';
  const sortedEvents=events.slice().sort((a,b)=>startOf(a)-startOf(b));
  const compactEvents=matchMedia('(max-width: 570px)');
  const expandedEvents=new Set();
  function renderEvents() {
    if(!events.length) return muted('Chùa chưa có sự kiện được đăng.');
    const now=Date.now();
    const upcoming=sortedEvents.filter(event=>endOf(event)>=now);
    const past=sortedEvents.filter(event=>endOf(event)<now).reverse();
    return '<h2 class="pane-title">Lịch sự kiện</h2>'+[['Đang và sắp diễn ra',upcoming],['Sự kiện trước đây',past]].filter(([,list])=>list.length).map(([title,list])=>'<section class="cards event-group"><h3>'+title+'</h3>'+list.map(event=>renderEvent(event,compactEvents.matches,expandedEvents.has(event.id))).join('')+'</section>').join('');
  }
  const panes = {
    overview:renderTempleOverview(t,guide,stays,photos,comments,data.guide),
    events:'',
    posts:renderPostCards(t,posts,comments),
    photos: photos.length?'<div class="gallery cards">'+photos.map(photo=>'<button class="photo-button" data-photo="'+E(photo.id)+'"><img loading="lazy" src="'+E(photo.url)+'" alt="'+E(photo.title||t.name)+'"><span>'+E(photo.title)+'</span></button>').join('')+'</div>':muted('Chùa chưa có ảnh.')
  };
  app.innerHTML=renderTempleDetail({temple:t,cover,overview:panes.overview,nextEvent:renderNextTempleEvent(sortedEvents),returnURL});
  const pane=app.querySelector('#pane');
  const detailPage=pane.closest('.detail');
  const eventNotice=app.querySelector('#next-event');
  let activePane;
  let eventsMarkup='';
  function updateEvents() {
    eventNotice.innerHTML=renderNextTempleEvent(sortedEvents);
    if(activePane==='events' && !pane.contains(document.activeElement)) {
      const nextMarkup=renderEvents();
      if(nextMarkup!==eventsMarkup) pane.innerHTML=eventsMarkup=nextMarkup;
    }
  }
  function setPane(key) {
    if(key==='overview' && activePane===key) return;
    if(activePane || key!=='overview') pane.innerHTML=key==='events'?(eventsMarkup=renderEvents()):panes[key];
    activePane=key;
    if(key==='overview') commentForm(pane.querySelector('[data-comment-target]'),'temples');
    detailPage.classList.toggle('detail-events',key==='events');
    eventNotice.hidden=key==='events';
    for (const button of app.querySelectorAll('[data-pane]')) {
      const active=button.dataset.pane===key;
      button.classList.toggle('active',active);
      button.setAttribute('aria-pressed',String(active));
    }
  }
  compactEvents.addEventListener('change',()=>{if(activePane==='events') setPane('events');});
  pane.addEventListener('toggle',event=>{
    const id=event.target.dataset.eventId;
    if(!id || !event.target.isConnected) return;
    if(event.target.open) expandedEvents.add(id);
    else expandedEvents.delete(id);
    eventsMarkup=renderEvents();
  },true);
  const hashes={overview:'gioi-thieu',events:'su-kien',posts:'bai-viet',photos:'hinh-anh'};
  const fromHash=()=>Object.keys(hashes).find(key=>'#'+hashes[key]===location.hash) || 'overview';
  app.querySelector('.tabs').addEventListener('click',event=>{
    const key=event.target.dataset.pane;
    if(!key) return;
    history.replaceState(null,'','#'+hashes[key]);
    setPane(key);
  });
  function followHash() {
    if(location.hash==='#app') return;
    const key=fromHash();
    if(key!==activePane) setPane(key);
    if(location.hash.startsWith('#gioi-thieu-')) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }
  window.addEventListener('hashchange',followHash);
  setPane(fromHash());
  followHash();
  if(events.length) {updateEvents();setInterval(updateEvents,15000);}
  pane.addEventListener('click',event=>{
    if(event.target.closest('#suggest')) {
      openModal('Góp ý chỉnh sửa','<form class="stack">'+dropdown('field','Thông tin cần chỉnh sửa',fields.temples.filter(f=>!['verified','areaSource','wardCode'].includes(f)).map(f=>[f,fieldNames[f]]),'address')+'<p class="tag" id="current-value"></p>'+textarea('value','Giá trị đề xuất')+input('source','','url',false,'Nguồn tham khảo')+submit('Gửi góp ý')+'</form>');
      const form=modalBody.querySelector('form');
      const showValue=()=>{form.querySelector('#current-value').textContent='Thông tin hiện tại · '+(t[form.elements.field.value] ?? 'Chưa cập nhật');};
      form.elements.field.onchange=showValue;
      showValue();
      bindForm(form,async (payload,status)=>{
        await api('suggestions',{...payload,temple:t.id});
        status.textContent='Đã gửi góp ý. Quản trị viên sẽ xem xét.';
        form.reset();showValue();
      });
    }
    const photo=photos.find(p=>p.id===event.target.closest('[data-photo]')?.dataset.photo);
    if(!photo) return;
    const approved=comments.filter(comment=>comment.kind==='photos' && comment.target===photo.id);
    openModal(photo.title,'<div class="stack"><img class="modal-img" src="'+E(photo.url)+'" alt="'+E(photo.title)+'"><div class="tag">'+credit(photo)+'</div>'+renderCommentSection('photo-comments',photo.id,approved)+'</div>');
    commentForm(modalBody.querySelector('[data-comment-target]'),'photos');
  });
  const linkedPhoto=query.get('anh');
  if(activePane==='photos' && linkedPhoto) {
    [...pane.querySelectorAll('[data-photo]')].find(button=>button.dataset.photo===linkedPhoto)?.click();
  }
}
function linkAuth(label) { return '<a class="text-link" href="/tai-khoan?return='+encodeURIComponent(location.pathname+location.search+location.hash)+'">'+E(label)+'</a>'; }
function accountPage() {
  const redirect=query.get('return') || '/';
  const destination=/^\/(?:$|(?:quan-tri|danh-sach|chua\/[a-z0-9-]+(?:\/bai-viet\/[a-z0-9-]+)?)(?:[?#]|$))/.test(redirect)?redirect:'/';
  app.innerHTML='<div class="wrap"><section class="login"><div class="card" id="account-card"></div></section></div>';
  const card=app.querySelector('#account-card');
  function show(mode) {
    if(identity.user) {
      card.innerHTML='<h1>Tài khoản</h1><p>'+E(identity.user.name)+'</p><div class="actions">'+(identity.user.role==='admin'?'<a class="btn primary" href="/quan-tri">Mở quản trị</a>':'')+'<button class="quiet" id="logout">Đăng xuất</button></div><p class="feedback" role="status"></p>';
      card.querySelector('#logout').onclick=async()=>{try{await api('account/logout',{});location.href='/';}catch(error){card.querySelector('.feedback').textContent=error.message;}};
      card.insertAdjacentHTML('beforeend','<section class="cards contributions"><h2>Đóng góp của tôi</h2><div id="my-contributions" role="status">Đang tải…</div></section>');
      const contributions=card.querySelector('#my-contributions');
      api('contributions').then(items=>{
        contributions.innerHTML=items.length?items.map(item=>'<article class="card contribution"><h3><a class="text-link" href="'+templePath(item.temple)+'">'+E(item.name)+'</a></h3><p class="tag">'+E(item.kind==='suggestions'?'Góp ý · '+fieldNames[item.label]:item.label)+' · '+E(reviewLabels[item.status])+'</p><p class="prose">'+E(item.text)+'</p>'+(item.note?'<p class="tag">'+E(item.note)+'</p>':'')+'</article>').join(''):muted('Bạn chưa gửi góp ý hay bình luận.');
      }).catch(error=>{contributions.textContent=error.message;});
      return;
    }
    const titles={login:'Đăng nhập',register:'Tạo tài khoản',setup:'Thiết lập quản trị'};
    card.innerHTML='<h1>'+titles[mode]+'</h1><form class="stack">'+(mode!=='login'?input('name','','text',true,'Tên hiển thị'):'')+input('email','','email',true,'Email')+input('password','','password',true,mode==='login'?'Mật khẩu':'Mật khẩu từ 10 ký tự')+submit(titles[mode])+'</form><div class="actions">'+(mode!=='login'?'<button class="quiet" data-mode="login">Đăng nhập</button>':'')+(mode!=='register'?'<button class="quiet" data-mode="register">Tạo tài khoản</button>':'')+(identity.setup && mode!=='setup'?'<button class="quiet" data-mode="setup">Thiết lập quản trị</button>':'')+'</div>';
    for(const button of card.querySelectorAll('[data-mode]')) button.onclick=()=>show(button.dataset.mode);
    bindForm(card.querySelector('form'),async payload=>{
      await api('account/'+mode,payload);
      sessionStorage.removeItem(guestSessionKey);
      location.href=mode==='setup'?'/quan-tri':destination;
    });
  }
  show(identity.setup && destination==='/quan-tri'?'setup':'login');
}

const adminLabels={temples:'Chùa',events:'Sự kiện',posts:'Bài viết',scriptures:'Kinh Phật',information:'Thông tin',photos:'Ảnh',stays:'Chỗ nghỉ',suggestions:'Góp ý',comments:'Bình luận','email-template':'Mẫu email'};
const independentPosts = new Set(['scriptures','information']);
const adminItemLabel = kind => ({scriptures:'bài kinh',information:'bài thông tin'}[kind] ?? adminLabels[kind].toLowerCase());
const commentEmailLabels={sent:'Resend đã nhận email để gửi.',failed:'Gửi email thông báo thất bại.',not_configured:'Chưa cấu hình Resend để gửi email.',unavailable:'Nội dung đang ẩn nên chưa gửi email.'};
const stayFieldLabels={title:'Tên chỗ nghỉ',stayAddress:'Địa chỉ chỗ nghỉ',stayOrder:'Thứ tự hiển thị',affiliateUrl:'Link affiliate HTTPS'};
function parseCSV(source) {
  const text=source.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  const delimiter=text.split('\n',1)[0].includes(';')?';':',';
  const rows=[];
  let row=[],value='',quoted=false,closed=false;
  for(let index=0;index<text.length;index++) {
    const c=text[index];
    if(quoted) {
      if(c==='"' && text[index+1]==='"') {value+='"';index++;}
      else if(c==='"') {quoted=false;closed=true;}
      else value+=c;
    } else if(c===delimiter || c==='\n') {
      row.push(value);value='';closed=false;
      if(c==='\n') {rows.push(row);row=[];}
    } else if(c==='"' && !value && !closed) quoted=true;
    else {
      if(closed || c==='"') throw Error('Tệp CSV có dấu ngoặc kép không hợp lệ.');
      value+=c;
    }
  }
  if(quoted) throw Error('Tệp CSV thiếu dấu ngoặc kép đóng.');
  if(value || row.length) rows.push([...row,value]);
  const header=rows.shift()?.map(name=>name.trim()) || [];
  if(!header.includes('name') || !['province','provinceCode'].some(key=>header.includes(key)) || new Set(header).size!==header.length) throw Error('Tệp CSV cần cột name, cột province hoặc provinceCode, và tên cột không trùng.');
  return rows.filter(values=>values.some(value=>value.trim())).map((values,index)=>{
    if(values.length!==header.length) throw Error('Kiểm tra số cột ở dòng '+(index+2)+'.');
    return Object.fromEntries(header.map((name,i)=>[name,values[i]]));
  });
}
async function adminPage() {
  app.innerHTML='<div class="wrap content admin"><h1>Quản trị danh bạ</h1><div id="admin-content"></div></div>';
  const panel=app.querySelector('#admin-content');
  if(identity.user?.role!=='admin') {
    panel.innerHTML='<div class="card"><p>'+(identity.setup?'Tạo tài khoản quản trị đầu tiên trên máy đang chạy website.':'Đăng nhập với tài khoản quản trị để tiếp tục.')+'</p>'+linkAuth(identity.setup?'Thiết lập quản trị':'Đăng nhập quản trị')+'</div>';
    return;
  }
  const {createRichEditor}=await import('./rich-editor.js');
  app.querySelector('h1').insertAdjacentHTML('afterend','<nav class="tabs" aria-label="Quản trị">'+Object.entries(adminLabels).map(([key,label])=>'<button data-section="'+key+'">'+label+'</button>').join('')+'</nav>');
  let active;
  let emailDraft;
  const {provinces}=await api('temples');
  const knownTemples=()=>api('admin/temples');
  function fieldEditor(field,item,temples,kind) {
    const value=item[field]??'';
    const label=(kind==='stays' && stayFieldLabels[field]) || fieldNames[field];
    if(field==='province') {
      const names=value && !provinces.includes(value)?[...provinces,value]:provinces;
      return dropdown(field,fieldNames[field],[['','Chọn tỉnh/thành'],...names.map(name=>[name,name])],value);
    }
    if(field==='wardCode') {
      const values=[['','Chưa xác định xã/phường']];
      if (value) values.push([value,item.ward || value]);
      return '<label class="field">Xã/phường<select name="wardCode"'+(item.province?'':' disabled')+'>'+options(values,value)+'</select></label>';
    }
    if(field==='temple') return dropdown(field,fieldNames[field],[['','Chọn chùa'],...temples.map(t=>[t.id,t.name+' · '+localityLabel(t)])],value);
    if(field==='category') {
      if(kind==='information') return dropdown(field,'Chủ đề',[['','Chọn chủ đề'],...Object.entries(informationCategories)],value);
      return dropdown(field,fieldNames[field],['Thông báo','Phát biểu của trụ trì','Hoạt động của chùa'].map(v=>[v,v]),value);
    }
    if(field==='tradition') return dropdown(field,label,[['','Chọn truyền thống'],...Object.entries(scriptureTraditions)],value);
    if(['description','features','body','summary','sources'].includes(field)) return textarea(field,label,value,field==='body' && !independentPosts.has(kind));
    if(['cover','allDay'].includes(field)) return '<label class="check"><input type="checkbox" name="'+field+'" value="true" '+(value?'checked':'')+'> '+fieldNames[field]+'</label>';
    const type=['start','end'].includes(field)?(item.allDay?'date':'datetime-local'):['verified','date'].includes(field)?'date':field==='affiliateUrl'?'url':field==='stayOrder'?'number':'text';
    return input(field,value,type,['name','title','start'].includes(field),label);
  }
  function edit(kind,item,temples) {
    const media=kind==='photos'?'<div class="span stack">'+(item.url?'<img class="admin-preview" src="'+E(item.url)+'" alt="Ảnh hiện tại">':'')+'<label class="field">Tải ảnh từ máy<input type="file" name="media" accept="image/jpeg,image/png,image/webp"></label><p class="tag">Chọn JPG, PNG hoặc WebP tối đa 4 MB. Có thể dùng đường dẫn HTTPS.</p></div>':'';
    const scripture=kind==='scriptures';
    const information=kind==='information';
    const visible=dropdown('visibility',scripture && item.builtin?'Hiển thị trong thư viện':'Hiển thị',
      Object.entries(visibilityLabels).filter(([value])=>!item.builtin || value!=='draft'),item.visibility ?? (item.id?'published':'draft'));
    const stayHelp=kind==='stays'?'<p class="span tag">Nhập cả hai tọa độ để hiện khoảng cách từ chùa. Số thứ tự nhỏ hiện trước. Có thể lưu nháp khi chưa có link affiliate.</p>':'';
    const editFields=scripture && item.builtin ? fields[kind].filter(field=>!['body','source'].includes(field)) : fields[kind];
    const statusHelp=scripture && item.builtin?'<p class="span tag">Bạn có thể sửa thông tin hoặc ẩn mục này trong thư viện. Bản gốc vẫn có đường dẫn riêng.</p>':'';
    const cover=information?`<section class="span information-cover-picker" aria-label="Ảnh bìa">
      <h3>Ảnh bìa</h3>
      <input type="hidden" name="image" value="${E(item.image)}">
      <img class="information-cover-preview" alt="Ảnh bìa đã chọn" hidden>
      <div class="actions">
        <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Tệp ảnh bìa" hidden>
        <button type="button" class="quiet" data-cover-upload>Tải ảnh lên</button>
        <button type="button" class="quiet" data-cover-library>Chọn từ thư viện</button>
        <button type="button" class="quiet" data-cover-remove hidden>Bỏ ảnh bìa</button>
      </div>
      <p class="feedback" data-cover-status role="status"></p>
      <details class="information-cover-details"${item.imageAlt || item.imageTitle || item.imageCaption ? ' open' : ''}>
        <summary>Mô tả và chú thích ảnh</summary>
        ${input('imageAlt',item.imageAlt,'text',false,'Mô tả ảnh (alt)')}
        ${input('imageTitle',item.imageTitle,'text',false,'Tiêu đề ảnh')}
        ${input('imageCaption',item.imageCaption,'text',false,'Chú thích ảnh')}
      </details>
      <dialog class="information-media-dialog" aria-labelledby="information-media-title">
        <header><h3 id="information-media-title">Thư viện ảnh</h3><button type="button" class="quiet" data-cover-close aria-label="Đóng">×</button></header>
        <input type="search" aria-label="Tìm ảnh trong thư viện" placeholder="Tìm theo tên ảnh">
        <p class="tag" data-cover-results role="status"></p>
        <div class="information-media-grid" data-cover-choices></div>
        <button type="button" class="quiet" data-cover-more hidden>Xem thêm ảnh</button>
      </dialog>
    </section>`:'';
    const controls=information
      ? '<div class="span information-writing-layout"><div class="information-writing-main">'+
        '<div class="information-editor-title">'+fieldEditor('title',item,temples,kind)+'</div>'+
        '<label class="field">Đường dẫn bài viết<span class="information-slug"><span aria-hidden="true">/thong-tin/</span>'+
        '<input name="slug" value="'+E(item.slug ?? item.id)+'" maxlength="80" required spellcheck="false" autocapitalize="off" autocomplete="off" aria-describedby="information-slug-help"></span>'+
        '<small class="tag" id="information-slug-help">Dùng chữ không dấu, số và dấu gạch ngang.</small></label>'+
        '<div data-information-editor></div><p class="feedback error" data-editor-feedback role="status"></p></div>'+
        '<div class="information-writing-settings" role="group" aria-label="Thông tin bài viết">'+
        editFields.filter(field=>!['title','body'].includes(field)).map(field=>field==='image'?cover:fieldEditor(field,item,temples,kind)).join('')+
        visible+'</div></div>'
      : editFields.map(field=>fieldEditor(field,item,temples,kind)).join('')+visible;
    modal.classList.toggle('information-editor-modal',information);
    const actions=information?'span information-editor-actions':'span';
    openModal((item.id?'Chỉnh sửa ':'Thêm ')+adminItemLabel(kind),'<form class="grid-form">'+media+stayHelp+statusHelp+controls+'<div class="'+actions+'">'+submit('Lưu')+'</div></form>');
    const form=modalBody.querySelector('form');
    let editor;
    let editorBusy=false;
    let coverBusy=false;
    if(information) {
      const slugField=form.elements.slug;
      let automaticSlug=!item.id;
      form.elements.title.addEventListener('input',()=>{
        if(automaticSlug) slugField.value=informationSlug(form.elements.title.value);
      });
      slugField.addEventListener('input',()=>{automaticSlug=false;});
      slugField.addEventListener('blur',()=>{
        slugField.value=informationSlug(slugField.value.trim().replace(/^\/thong-tin\//,''));
      });
      const button=form.querySelector('button[type=submit]');
      editor=createRichEditor({
        container:form.querySelector('[data-information-editor]'),
        value:item.document,
        fallbackBody:item.body,
        uploadFile:uploadInformationImage,
        onBusy:busy=>{editorBusy=busy;button.disabled=editorBusy||coverBusy;},
        onStatus:message=>{form.querySelector('[data-editor-feedback]').textContent=message;},
      });
      bindInformationCover(form.querySelector('.information-cover-picker'),busy=>{
        coverBusy=busy;
        button.disabled=editorBusy||coverBusy;
      });
      modal.addEventListener('close',()=>{
        editor.destroy();
        if(!modal.open) modal.classList.remove('information-editor-modal');
      },{once:true});
    }
    if(independentPosts.has(kind) && !item.builtin) {
      const button=form.querySelector('button[type="submit"]');
      const reflectStatus=()=>{
        const published=form.elements.visibility.value==='published';
        if(form.elements.body) form.elements.body.required=published;
        button.textContent=published?(item.visibility==='published'?'Lưu thay đổi':'Đăng bài'):form.elements.visibility.value==='draft'?'Lưu nháp':'Lưu';
      };
      form.elements.visibility.addEventListener('change',reflectStatus);
      reflectStatus();
    }
    if(kind==='temples') bindWardSelect(form.elements.province,form.elements.wardCode,'Chưa xác định xã/phường',true);
    if(kind==='events') form.elements.allDay.onchange=()=>{
      for(const name of ['start','end']) {
        const element=form.elements[name];
        const previous=element.value;
        element.type=form.elements.allDay.checked?'date':'datetime-local';
        element.value=form.elements.allDay.checked?previous.slice(0,10):previous.length===10?previous+'T00:00':previous;
      }
    };
    bindForm(form,async ({media,...payload})=>{
      if(media?.size) payload.upload=await readImageUpload(media);
      if(editor) {
        if(editorBusy||coverBusy) throw Error('Vui lòng chờ ảnh tải xong.');
        payload.document=editor.getValue();
        if(payload.visibility==='published' && !payload.document.blocks.some(block=>block.type==='image'||block.children.some(run=>run.text.trim()))) {
          editor.focus();
          throw Error('Nhập nội dung trước khi đăng bài.');
        }
      }
      await api('admin/'+kind,{...payload,id:item.id,revision:item.revision ?? 0});
      modal.close();
      await show(kind);
    });
  }
  function importDialog() {
    const template=fields.temples.join(',');
    const uri='data:text/csv;charset=utf-8,'+encodeURIComponent('\uFEFF'+template+'\r\n');
    openModal('Nhập danh sách chùa','<form class="stack"><p>Chọn CSV UTF-8, tối đa 500 hồ sơ mỗi lượt.</p><a class="text-link" download="mau-nhap-chua.csv" href="'+uri+'">Tải mẫu CSV</a><input aria-label="Chọn tệp CSV" type="file" name="csv" accept=".csv,text/csv" required>'+dropdown('visibility','Hiển thị sau khi nhập',[['draft','Bản nháp'],['published','Công khai']],'draft')+submit('Kiểm tra CSV')+'</form>');
    const form=modalBody.querySelector('form');
    const button=form.querySelector('button[type="submit"]');
    let checkedFile;
    form.onchange=()=>{checkedFile=undefined;button.textContent='Kiểm tra CSV';form.querySelector('.feedback').textContent='';};
    bindForm(form,async (payload,status)=>{
      if(payload.csv.size>1000000) throw Error('Chọn tệp CSV dưới 1 MB.');
      const file=form.elements.csv.files[0];
      const rows=parseCSV(await file.text());
      const preview=checkedFile!==file;
      const result=await api('admin/temples/import',{rows,visibility:payload.visibility,preview});
      if(preview) {
        checkedFile=file;
        button.textContent='Nhập hồ sơ';
        status.textContent=result.count+' hồ sơ hợp lệ. Chọn Nhập hồ sơ để lưu.';
        return;
      }
      status.textContent='Đã nhập '+result.count+' hồ sơ.';
      form.reset();
      checkedFile=undefined;
      button.textContent='Kiểm tra CSV';
      await show('temples');
    });
  }
  function renderEmailTemplate(template) {
    panel.innerHTML='<section class="card stack"><h2>Email duyệt bình luận</h2><form class="stack">'+
      input('subject',template.subject,'text',true,'Tiêu đề')+textarea('message','Lời nhắn',template.message,true)+
      textarea('signature','Chữ ký (không bắt buộc)',template.signature)+
      '<p class="tag">Website tự chèn nội dung và đường dẫn đến bình luận khi gửi.</p>'+submit('Lưu mẫu email')+'</form>'+
      '<section class="card stack" aria-labelledby="email-preview-title"><h3 id="email-preview-title">Xem trước</h3><strong data-email-subject></strong><p class="prose" data-email-body></p></section></section>';
    const form=panel.querySelector('form');
    for(const [name,limit] of Object.entries(commentEmailLimits)) form.elements[name].maxLength=limit;
    const previewSubject=panel.querySelector('[data-email-subject]');
    const previewBody=panel.querySelector('[data-email-body]');
    const exampleUrl=new URL('/chua/thien-mu/bai-viet/thien-mu-kien-truc#binh-luan',location.origin).href;
    const preview=({subject,...body})=>{
      previewSubject.textContent=subject.trim();
      previewBody.textContent=commentEmailText(body,exampleUrl,'Cảm ơn Chùa Việt đã chia sẻ thông tin.');
    };
    preview(template);
    form.addEventListener('input',()=>{
      emailDraft=Object.fromEntries(new FormData(form));
      preview(emailDraft);
    });
    bindForm(form,async (payload,status)=>{
      const submitted=emailDraft;
      const saved=await api('admin/email-template',payload);
      if(emailDraft!==submitted) {
        status.textContent='Đã lưu. Bạn còn thay đổi chưa lưu.';
        return;
      }
      emailDraft=null;
      for(const [name,value] of Object.entries(saved)) form.elements[name].value=value;
      preview(saved);
      status.textContent='Đã lưu mẫu email.';
    });
  }
  async function show(kind) {
    active=kind;
    for(const button of app.querySelectorAll('[data-section]')) {
      button.classList.toggle('active',button.dataset.section===kind);
      button.setAttribute('aria-pressed',String(button.dataset.section===kind));
    }
    panel.innerHTML=muted('Đang tải…');
    try {
      if(kind==='email-template') {
        const template=emailDraft ?? await api('admin/email-template');
        if(active===kind) renderEmailTemplate(template);
        return;
      }
      const scripture=kind==='scriptures';
      const independent=independentPosts.has(kind);
      const topic=item=>scripture?[scriptureTraditions[item.tradition],item.collection].filter(Boolean).join(' · '):informationCategories[item.category];
      const [items,temples]=await Promise.all([api('admin/'+kind),independent?[]:knownTemples()]);
      if(active!==kind) return;
      const byTemple=new Map(temples.map(t=>[t.id,t]));
      if(fields[kind]) {
        panel.innerHTML='<div class="actions"><button class="primary" id="add-record">Thêm '+adminItemLabel(kind)+'</button>'+(kind==='temples'?'<button class="quiet" id="import">Nhập CSV</button>':'')+'</div><div class="admin-filters">'+input('record-search','','search',false,'Tìm trong danh sách')+dropdown('record-status','Trạng thái',[['','Tất cả'],...Object.entries(visibilityLabels)],'')+'</div><p class="tag" id="record-count" role="status"></p><div class="cards admin-list"></div>';
        panel.querySelector('#add-record').onclick=()=>edit(kind,{},temples);
        panel.querySelector('#import')?.addEventListener('click',importDialog);
        const list=panel.querySelector('.admin-list');
        const search=panel.querySelector('[name="record-search"]');
        const filter=panel.querySelector('[name="record-status"]');
        let limit=30;
        function renderList() {
          const matches=items.filter(item=>{
            const temple=kind==='temples'?item:byTemple.get(item.temple);
            const searchable=independent?[item.title,topic(item),item.code,item.author]:[item.title,item.stayAddress,temple?.name,temple?.ward,temple?.province,temple?.address];
            return (!filter.value || filter.value===(item.visibility ?? 'published')) && fold(searchable.join(' ')).includes(fold(search.value.trim()));
          });
          panel.querySelector('#record-count').textContent=matches.length+' mục';
          list.innerHTML=matches.slice(0,limit).map(item=>{
            const temple=kind==='temples'?item:byTemple.get(item.temple);
            const subtitle=independent?topic(item):kind==='temples'?localityLabel(item):temple?.name;
            const view=independent
              ? (item.visibility==='published'?'<a class="text-link" href="'+E(item.href)+'">Xem bài</a>':'')
              : ((temple?.visibility ?? 'published')==='published'?'<a class="text-link" href="'+templePath(item.temple||item.id)+'">Xem chùa</a>':'');
            return '<article class="card event-feature"><div><h3>'+E(item.name||item.title)+'</h3><p class="tag">'+E(subtitle)+' · '+E(visibilityLabels[item.visibility ?? 'published'])+'</p></div><div class="actions">'+view+'<button class="quiet" data-edit="'+E(item.id)+'">Sửa</button></div></article>';
          }).join('')||muted('Không có mục phù hợp.');
          if(matches.length>limit) list.insertAdjacentHTML('beforeend','<button class="quiet" id="more-admin">Xem thêm</button>');
        }
        list.onclick=event=>{
          const target=event.target.closest('[data-edit]');
          if(target) edit(kind,items.find(item=>item.id===target.dataset.edit),temples);
          if(event.target.closest('#more-admin')) {limit+=30;renderList();}
        };
        search.oninput=filter.onchange=()=>{limit=30;renderList();};
        renderList();
        return;
      }
      const sorted=items.slice().sort((a,b)=>Number(a.status!=='pending')-Number(b.status!=='pending')||b.created.localeCompare(a.created));
      panel.innerHTML='<div class="cards admin-list">'+(sorted.map(item=>{
        const status=reviewLabels[item.status];
        const content=kind==='suggestions'?'<div class="review-grid">'+[['Lúc gửi',item.before],['Hiện tại',item.current],['Đề xuất',item.value]].map(([title,value])=>'<div><b>'+title+'</b>'+E(value??'Chưa có')+'</div>').join('')+'</div>'+link(item.source,'Nguồn góp ý'):'<p class="prose">'+E(item.text)+'</p><p class="tag">'+E(item.targetTitle || {temples:'Giới thiệu',photos:'Ảnh',posts:'Bài viết'}[item.kind])+'</p>';
        const changed=kind==='suggestions' && item.before!==item.current;
        const state=item.status==='pending'?'<div class="actions">'+(changed?'<label class="check"><input type="checkbox" data-confirm> Áp dụng trên giá trị hiện tại</label>':'')+'</div>'+input('review-note','','text',false,'Ghi chú phản hồi')+'<div class="actions"><button class="primary" data-review="approved">Duyệt</button><button class="quiet" data-review="rejected">Từ chối</button></div><p class="feedback" role="status"></p>':'<p class="tag">'+E(item.reviewedBy)+' · '+E(dateFormat.format(Date.parse(item.reviewedAt)))+'</p>'+(item.note?'<p>'+E(item.note)+'</p>':'');
        const emailStatus=kind==='comments' && commentEmailLabels[item.emailStatus];
        return '<article class="card" data-id="'+E(item.id)+'"><h3><a class="text-link" href="'+templePath(item.temple)+'">'+E(byTemple.get(item.temple)?.name)+'</a>'+(item.field?' · '+E(fieldNames[item.field]):'')+'</h3><p class="tag">'+E(status)+' · '+E(item.author)+'</p>'+content+state+(emailStatus?'<p class="tag">'+E(emailStatus)+'</p>':'')+'</article>';
      }).join('')||muted('Chưa có mục nào.'))+'</div>';
      for(const button of panel.querySelectorAll('[data-review]')) button.onclick=async()=>{
        const card=button.closest('[data-id]');
        const item=items.find(x=>x.id===card.dataset.id);
        const status=button.dataset.review;
        if(status==='approved' && card.querySelector('[data-confirm]:not(:checked)')) {
          card.querySelector('.feedback').textContent='Xác nhận giá trị hiện tại trước khi duyệt.';
          return;
        }
        for(const action of card.querySelectorAll('[data-review]')) action.disabled=true;
        try {await api('admin/'+kind,{id:item.id,status,note:card.querySelector('[name="review-note"]').value,confirmCurrent:card.querySelector('[data-confirm]:checked')?item.current:undefined});await show(kind);}
        catch(error){card.querySelector('.feedback').textContent=error.message;for(const action of card.querySelectorAll('[data-review]')) action.disabled=false;}
      };
    } catch(error) { if(active===kind) panel.innerHTML=muted(error.message); }
  }
  for(const button of app.querySelectorAll('[data-section]')) button.onclick=()=>show(button.dataset.section);
  await show('temples');
}

async function loadIdentity() {
  const needsSetup=path==='/tai-khoan' || path==='/quan-tri';
  if(!needsSetup && Number(sessionStorage.getItem(guestSessionKey))>Date.now()) {
    identity={user:null};
    return;
  }
  identity=await api(needsSetup?'session':'session?public=1');
  if(!needsSetup && !identity.user) sessionStorage.setItem(guestSessionKey,String(Date.now()+180000));
  const userLink=document.querySelector('#account');
  if(userLink && identity.user) {
    userLink.textContent=identity.user.role==='admin'?'Quản trị':'Tài khoản';
    if(identity.user.role==='admin') userLink.href='/quan-tri';
  }
}

for(const nav of document.querySelectorAll('.topbar nav a')) if(nav.getAttribute('href')===path) { nav.classList.add('active');nav.setAttribute('aria-current','page'); }
const scriptureLibrary = app.querySelector('.scripture-library');
if (scriptureLibrary) {
  const search = scriptureLibrary.querySelector('input[type=search]');
  const filter = scriptureLibrary.querySelector('.scripture-filter');
  const status = scriptureLibrary.querySelector('.scripture-search-status');
  const entries = Array.from(scriptureLibrary.querySelectorAll('[data-tradition]'), item => ({
    item,
    text: fold(item.querySelector('.scripture-entry-copy').textContent).replace(/[\s-]+/g, ' '),
  }));
  const updateReadings = () => {
    const words = fold(search.value).trim().split(/[\s-]+/).filter(Boolean);
    let found = false;
    for (const { item, text } of entries) {
      const matchesTradition = !filter.value || item.dataset.tradition === filter.value;
      item.hidden = !matchesTradition || !words.every(word => text.includes(word));
      found ||= !item.hidden;
    }
    status.textContent = found ? '' : 'Không tìm thấy bài kinh. Hãy thử từ khóa hoặc truyền thống khác.';
  };

  search.addEventListener('input', updateReadings);
  filter.addEventListener('change', updateReadings);
  window.addEventListener('pageshow', updateReadings);
  search.closest('label').hidden = false;
  filter.hidden = false;
  updateReadings();
}

const directoryResults = app.querySelector('#directory-results');
if (directoryResults) {
  const home = path === '/';
  const searchForm = app.querySelector('.searchbar');
  bindWardSelect(searchForm.elements.province,searchForm.elements.ward,'Tất cả xã/phường');
  const showFallback = bindSearchSuggestions(searchForm);
  const requestPage = (offset = 0) => {
    const params = new URLSearchParams();
    for (const key of ['q', 'province', 'ward']) if (query.has(key)) params.set(key, query.get(key));
    params.set('view', home && !offset ? 'home' : 'list');
    if (offset) params.set('offset', offset);
    return api('temples?'+params);
  };
  const initialPage = requestPage();
  loadIdentity().catch(() => {});
  try {
    const data = await initialPage;
    if (data.directoryCounts) {
      for (const counter of app.querySelectorAll('[data-directory-count]')) {
        counter.textContent = data.directoryCounts[counter.dataset.directoryCount].toLocaleString('vi-VN');
      }
    }
    showFallback(data.suggestions);
    await directory(data,home,searchForm,directoryResults,requestPage);
  } catch {
    directoryResults.setAttribute('aria-busy','false');
    directoryResults.innerHTML = '<p class="empty" role="status">Chưa tải được kết quả. Hãy thử tìm kiếm lại.</p>';
  }
} else try {
  await loadIdentity();
  if(legalPage) document.querySelector('.footer-links [href="'+path+'"]').setAttribute('aria-current','page');
  if(path==='/tai-khoan') accountPage();
  else if(path==='/quan-tri') await adminPage();
  else if(articlePage) {
    const target=app.querySelector('[data-comment-target]');
    if(target) commentForm(target,'posts');
  }
  else if(path.startsWith('/chua/')) {
    const initialData=document.querySelector('#temple-data');
    await detail(initialData?JSON.parse(initialData.textContent):await api('temples/'+path.split('/')[2]));
  }
} catch(error) {
  if(!legalPage && !articlePage && !scripturePage && !informationPage) app.innerHTML='<div class="wrap content card"><h2>Không thể mở trang</h2><p>'+E(error.message)+'</p><a class="text-link" href="/">Về trang chủ</a></div>';
}

