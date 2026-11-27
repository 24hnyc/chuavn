
import { createServer } from 'node:http';
import { isIP } from 'node:net';
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { clearTempleCovers, contributionIndex, contributionsForUser } from './src/contribution-queries.mjs';
import { readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, extname } from 'node:path';
import { temples, photos, sourcedTemples, thienMuProfile, thienMuContent, thienMuPostBodies } from './seed.mjs';
import { isDuplicateTemple, templeLocality, templeLocalityIndex, templeSuggestionLocality, templeWithEditLocality, validateTempleLocality, wardOptions } from './src/administrative-areas.mjs';
import { legalPages } from './legal-pages.mjs';
import { directoryData, isDirectoryPath, renderDirectoryShell } from './src/directory.mjs';
import { isPageNavigation, notFoundResponse } from './src/not-found.mjs';
import { greatCompassionArticle, renderGreatCompassionArticle, renderScriptureLibrary, renderScriptureArticle, scriptureArticleMetadata, scriptureArticleRoute, scriptureEntries, scriptureLibrary, prepareScripture, scriptureListingSQL, scriptureWriteSQL } from './src/scripture-library.mjs';
import { practiceCatalog } from './src/practice.mjs';
import { addPublicCanonical, canonicalTempleId, publicRedirectPath } from './src/public-routes.mjs';
import { informationPage, informationRoute, informationListingSQL, informationWriteSQL, initialInformationArticle, informationEntries, prepareInformation, informationIndex, informationArticle } from './src/information.mjs';
import { informationImagePrefix, informationImagePublishedSQL, informationMediaEntries, informationMediaSQL, informationPublicPhotosSQL, informationArticleSQL } from './src/information.mjs';
import { informationImagePath } from './public/rich-editor-model.js';
import { stayFields, validateStay } from './src/stays.mjs';
import { canReplyToComment, commentAuthor, commentEmailTemplateId, limitGuestComments, notifyCommentApproval, validateCommentEmail } from './src/comment-notifications.mjs';
import { defaultCommentEmail } from './public/comment-email.js';
import { withoutHeaderAccount } from './public/html.js';
import { templeGuidesData } from './public/temple-guides-data.js';
import { escapeHTML, renderTempleGuide, getTempleGuideMeta } from './public/temple-guide-renderer.js';
import { selectTempleCover } from './public/temple-cover.js';
import { renderTempleDetail, renderTempleOverview } from './public/temple-detail.js';
import { renderNextTempleEvent, startOf } from './public/temple-events.js';
import { excerpt, isHistorical, postPath, renderPostArticle, renderPostCards } from './public/temple-post.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const publicMode = process.env.PAGODA_PUBLIC_MODE === '1';
const origin = publicOrigin();
if (publicMode && !origin) throw new Error('PAGODA_PUBLIC_MODE requires PAGODA_PUBLIC_ORIGIN with HTTPS.');
const publicHost = origin && new URL(origin).host;
const cookieFlags = '; HttpOnly; SameSite=Strict; Path=/' + (publicMode ? '; Secure' : '');
const dataDir = process.env.PAGODA_DATA_DIR || resolve(root, 'data');
await mkdir(dataDir, { recursive: true });
const db = new DatabaseSync(resolve(dataDir, 'directory.sqlite'));
db.exec("PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS records (kind TEXT, id TEXT, body TEXT NOT NULL, PRIMARY KEY(kind,id)); CREATE TABLE IF NOT EXISTS images (id TEXT PRIMARY KEY, mime TEXT NOT NULL, bytes BLOB NOT NULL);");
db.exec(templeLocalityIndex);
db.exec(contributionIndex);
db.exec("CREATE INDEX IF NOT EXISTS records_by_temple ON records (kind,json_extract(body,'$.temple'))");
const get = (kind,id) => JSON.parse(db.prepare('SELECT body FROM records WHERE kind=? AND id=?').get(kind,id)?.body || 'null');
const all = kind => db.prepare('SELECT body FROM records WHERE kind=? ORDER BY rowid').all(kind).map(record => JSON.parse(record.body));
const put = (kind,item) => db.prepare('INSERT INTO records VALUES (?,?,?) ON CONFLICT(kind,id) DO UPDATE SET body=excluded.body').run(kind,item.id,JSON.stringify(item));
const del = (kind,id) => db.prepare('DELETE FROM records WHERE kind=? AND id=?').run(kind,id);
function transaction(run,preview=false) {
  db.exec('BEGIN IMMEDIATE');
  try { const result = run(); db.exec(preview?'ROLLBACK':'COMMIT'); return result; }
  catch (error) { db.exec('ROLLBACK'); throw error; }
}
if (!get('meta','seed')) transaction(() => {
  for (const temple of temples) put('temples',temple);
  for (const photo of photos) put('photos',{...photo,id:randomUUID()});
  put('meta',{id:'seed'});
});
const normalize = value => String(value ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').trim();
const slug = text => normalize(text).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const now = () => new Date().toISOString();
const clean = (value, max = 500) => String(value ?? '').trim().slice(0,max);
function fail(message,status=400) { throw Object.assign(new Error(message),{status}); }
const isPublic = record => record && (record.visibility ?? 'published') === 'published';
function visibility(input,old) {
  const value = input.visibility ?? old?.visibility ?? 'published';
  if (!['draft','published','archived'].includes(value)) fail('Trạng thái hiển thị không hợp lệ.');
  return value;
}
function checkRevision(input,old) {
  if (input.revision !== undefined && input.revision !== (old?.revision ?? 0)) fail('Dữ liệu vừa được thay đổi. Đóng biểu mẫu và tải lại danh sách trước khi sửa.',409);
}
function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
}
function needed(value,message) { if (!value) fail(message); return value; }
function requireAdmin(user) { if (user?.role !== 'admin') fail('Bạn cần đăng nhập với quyền quản trị.',403); }
const templeFields = ['name','province','address','aliases','lat','lng','description','founded','hours','source','abbot','area','areaSource','features','verified'];
const suggestFields = templeFields.filter(f => !['verified','areaSource'].includes(f));
const contentFields = {
  events:['temple','title','body','start','end','allDay','lunar','venue','timeNote','source'],
  posts:['temple','title','body','category','speaker','date','image','source'],
  photos:['temple','title','url','credit','source','license','cover'],
  stays:stayFields
};
function safeLink(value,local=false) {
  if (!value) return '';
  if (local && /^\/[\w-]+\.(?:jpe?g|png|webp)$/i.test(value)) return value;
  try { if (new URL(value).protocol === 'https:') return value; } catch {}
  fail('Đường dẫn phải bắt đầu bằng https://.');
}
function templeRecord(input,id) {
  const record = Object.fromEntries(templeFields.map(field => [field,clean(input[field],['description','features'].includes(field)?8000:600)]));
  for (const [field,max] of [['lat',90],['lng',180]]) {
    const n = record[field] === '' ? null : Number(record[field]);
    if (n !== null && (!Number.isFinite(n) || Math.abs(n)>max)) fail('Tọa độ không hợp lệ.');
    record[field] = n;
  }
  needed(record.name,'Nhập tên chùa.');
  const locality = validateTempleLocality(record,input,normalize,fail);
  safeLink(record.source);
  safeLink(record.areaSource);
  if (record.verified && !validDate(record.verified)) fail('Ngày xác minh không hợp lệ.');
  if (record.verified && !record.source) fail('Cần ghi nguồn khi xác minh hồ sơ.');
  return {...record,...locality,id};
}
function saveTemple(input) {
  const old = input.id && get('temples',input.id);
  if (input.id && !old) fail('Không tìm thấy hồ sơ.',404);
  checkRevision(input,old);
  const item = {...old,...templeRecord(templeWithEditLocality(input,old,normalize),input.id)};
  const id = input.id || [slug(item.name).slice(0,120) || 'chua',slug(item.province),item.wardCode].filter(Boolean).join('-');
  if (!/^[a-z0-9][a-z0-9-]{1,200}$/.test(id)) fail('Mã hồ sơ không hợp lệ.');
  item.visibility = visibility(input,old);
  item.revision = (old?.revision ?? 0)+1;
  if (all('temples').some(t => isDuplicateTemple(t,item,normalize))) fail('Hồ sơ chùa có cùng tên và địa bàn đã tồn tại. Kiểm tra hồ sơ trước khi lưu.',409);
  item.id = !old && get('temples',id) ? id + '-' + randomUUID().slice(0,8) : id;
  put('temples',item);
  return item;
}
if (!get('meta','sourced-temples-v1')) transaction(()=>{
  const existing=all('temples');
  for (const source of sourcedTemples) {
    if (existing.some(t=>t.id===source.id || isDuplicateTemple(t,source,normalize))) continue;
    put('temples',templeRecord(source,source.id));
  }
  put('meta',{id:'sourced-temples-v1'});
});
if (!get('meta','thien-mu-profile-v1')) transaction(()=>{
  const baseline=temples.find(item=>item.id==='thien-mu');
  const temple=get('temples','thien-mu');
  if (temple) {
    const additions=Object.fromEntries(Object.entries(thienMuProfile).filter(([field])=>!temple[field] || temple[field]===baseline[field]));
    if (temple.area && temple.area!==thienMuProfile.area) delete additions.areaSource;
    if (Object.keys(additions).length) put('temples',{...temple,...additions,revision:(temple.revision ?? 0)+1});
    for (const [kind,items] of Object.entries(thienMuContent)) for (const item of items) {
      if (!get(kind,item.id)) put(kind,{...item,temple:temple.id,created:now()});
    }
  }
  put('meta',{id:'thien-mu-profile-v1'});
});
if (!get('meta','thien-mu-editorial-v1')) transaction(()=>{
  const events=get('events','thien-mu-tuong-niem-2026');
  if(events && !events.revision) put('events',{...events,allDay:false,start:'2026-05-07T09:30',timeNote:'Giờ cử hành lễ cúng ngọ'});
  const calendar=get('events','thien-mu-vu-lan-2027');
  if(calendar && !calendar.revision) put('events',{...calendar,timeNote:'Giờ tổ chức chưa được xác nhận'});
  const earlier=get('events','thien-mu-tuong-niem-2025');
  if(earlier && !earlier.revision) put('events',{...earlier,allDay:false,start:'2025-04-18T09:30',timeNote:'Giờ cử hành lễ cúng ngọ'});
  const post=get('posts','thien-mu-kien-truc');
  if(post && !post.revision) put('posts',{...post,image:'/thien-mu-chinh-dien.jpg'});
  put('meta',{id:'thien-mu-editorial-v1'});
});
if (!get('meta','thien-mu-post-bodies-v1')) transaction(()=>{
  for (const [id,body] of Object.entries(thienMuPostBodies)) {
    const post=get('posts',id);
    if(post && !post.revision) put('posts',{...post,body});
  }
  put('meta',{id:'thien-mu-post-bodies-v1'});
});
const imageMime = bytes => {
  if (bytes[0]===255 && bytes[1]===216 && bytes[2]===255 && bytes.at(-2)===255 && bytes.at(-1)===217) return 'image/jpeg';
  if (bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a' && bytes.subarray(12,16).toString()==='IHDR') return 'image/png';
  if (bytes.subarray(0,4).toString()==='RIFF' && bytes.subarray(8,12).toString()==='WEBP') return 'image/webp';
  return null;
};
const imageId = url => /^\/anh\/([a-f0-9-]{36})$/.exec(url || '')?.[1];
function saveImage(encoded, prefix = '') {
  if (typeof encoded !== 'string' || encoded.length>5_592_408 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) fail('Ảnh tải lên phải nhỏ hơn hoặc bằng 4 MB.');
  const bytes=Buffer.from(encoded,'base64');
  const mime=imageMime(bytes);
  if (!mime || bytes.length>4*1024*1024) fail('Chọn tệp JPG, PNG hoặc WebP hợp lệ, tối đa 4 MB.');
  const id=randomUUID();
  db.prepare('INSERT INTO images VALUES (?,?,?)').run(prefix + id,mime,bytes);
  return (prefix ? '/anh-thong-tin/' : '/anh/')+id;
}
function saveContent(kind,input) {
  const item = Object.fromEntries(contentFields[kind].map(f => [f,f==='affiliateUrl'?String(input[f]??'').trim():clean(input[f],f==='body'?14000:700)]));
  const old = input.id && get(kind,input.id);
  if (input.id && !old) fail('Không tìm thấy nội dung.',404);
  checkRevision(input,old);
  item.visibility = visibility(kind==='stays' && !old ? {visibility:input.visibility??'draft'} : input,old);
  item.revision = (old?.revision ?? 0)+1;
  if (old && old.temple !== item.temple) fail('Nội dung đã tạo thuộc hồ sơ chùa ban đầu.');
  needed(get('temples',item.temple),'Chọn chùa.');
  needed(item.title,'Nhập tiêu đề.');
  safeLink(item.source);
  if (kind === 'photos') {
    const previousImage=imageId(old?.url);
    if (input.upload) item.url=saveImage(input.upload);
    else if (!previousImage || item.url!==old.url) needed(safeLink(item.url,true),'Tải ảnh lên hoặc nhập URL ảnh.');
    if (previousImage && old.url!==item.url) db.prepare('DELETE FROM images WHERE id=?').run(previousImage);
    safeLink(item.license);
    item.cover = item.cover === 'true';
    if (item.cover && isPublic(item)) db.prepare(clearTempleCovers).run(item.temple,old?.id || '');
  } else if (kind==='stays') validateStay(item,fail);
  else needed(item.body,'Nhập nội dung.');
  if (kind === 'events') {
    item.allDay = item.allDay === 'true';
    const valid = date => validDate(date.slice(0,10)) && (item.allDay ? date.length===10 : /T(?:[01]\d|2[0-3]):[0-5]\d$/.test(date.slice(10)) && date.length===16);
    if (!valid(item.start) || (item.end && (!valid(item.end) || item.end < item.start))) fail('Kiểm tra thời gian bắt đầu và kết thúc.');
  }
  if (kind === 'posts' && item.date && !validDate(item.date)) fail('Ngày bài viết không hợp lệ.');
  if (kind === 'posts') safeLink(item.image,true);
  if (kind === 'posts' && item.category === 'Phát biểu của trụ trì') {
    needed(item.speaker,'Nhập tên người phát biểu.');
    needed(item.date,'Nhập ngày phát biểu.');
  }
  const id=old?.id || (kind==='posts'?((slug(item.title).slice(0,72).replace(/-$/,'') || 'bai-viet')+'-'+randomUUID().slice(0,8)):randomUUID());
  if (kind==='posts') {
    item.publishedAt=old?.publishedAt || (!isPublic(old) && isPublic(item)?now():undefined);
    if(old) item.updatedAt=now();
  }
  return storeRecord(kind,{...item,id,created:old?.created || now()});
}
function storeRecord(kind,item) { put(kind,item); return item; }
const passwordHash = (password,salt) => scryptSync(password,salt,64).toString('hex');
const hashToken = token => createHash('sha256').update(token).digest('hex');
function session(req) {
  const token = req.headers.cookie?.match(/(?:^|; )pagoda=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (!token) return {};
  const id = hashToken(token);
  const session = get('sessions',id);
  const user = session?.expires>Date.now() ? get('users',session.user) : null;
  return {id,user:publicMode && user?.role==='admin' ? null : user};
}
function startSession(res,user) {
  const token = randomBytes(32).toString('hex');
  put('sessions',{id:hashToken(token),user:user.id,expires:Date.now()+604800000});
  res.setHeader('Set-Cookie','pagoda='+token+cookieFlags+'; Max-Age=604800');
  return publicUser(user);
}
const publicUser = user => user ? {name:user.name,role:user.role} : null;
async function readJSON(req,limit=1_000_000) {
  if (!req.headers['content-type']?.startsWith('application/json')) fail('Định dạng yêu cầu không hợp lệ.',415);
  let data = '';
  for await (const chunk of req.setEncoding('utf8')) {
    data += chunk;
    if (data.length > limit) fail('Dữ liệu vượt giới hạn cho phép.',413);
  }
  try { const body = JSON.parse(data); if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error(); return body; }
  catch { fail('Dữ liệu JSON không hợp lệ.'); }
}
const attempts = new Map();
function account(req,res,action,input) {
  if (publicMode && action==='setup') fail('Không tìm thấy đường dẫn.',404);
  const clientIP = req.headers['cf-connecting-ip'];
  const key = publicMode && typeof clientIP==='string' && isIP(clientIP) ? clientIP : req.socket.remoteAddress;
  const history = (attempts.get(key) || []).filter(time=>Date.now()-time<600000);
  if (history.length>=25) fail('Bạn thao tác quá nhiều. Hãy thử lại sau.',429);
  attempts.set(key,[...history,Date.now()]);
  const email = clean(input.email,200).toLowerCase();
  const password = clean(input.password,200);
  const existing = get('users',email);
  if (action==='login') {
    const salt = existing?.salt || 'dummy-salt';
    const valid = timingSafeEqual(Buffer.from(passwordHash(password,salt),'hex'),Buffer.from(existing?.hash || '0'.repeat(128),'hex'));
    if (!existing || !valid || (publicMode && existing.role==='admin')) fail('Email hoặc mật khẩu không đúng.',401);
    return startSession(res,existing);
  }
  const admin = action==='setup';
  if (admin && (!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(key) || all('users').some(u=>u.role==='admin'))) fail('Quản trị viên đã được thiết lập hoặc yêu cầu không đến từ máy chủ.',403);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length<10) fail('Nhập email hợp lệ và mật khẩu từ 10 ký tự.');
  if (existing) fail('Email này đã có tài khoản.',409);
  const salt = randomBytes(16).toString('hex');
  const user = { id:email,name:needed(clean(input.name,80),'Nhập tên hiển thị.'),salt,hash:passwordHash(password,salt),role:admin?'admin':'member' };
  put('users',user);
  return startSession(res,user);
}
function review(kind,input,user) {
  const item = get(kind,input.id);
  if (!item || item.status!=='pending') fail('Đề mục đã được xử lý.',409);
  if (!['approved','rejected'].includes(input.status)) fail('Chọn kết quả phê duyệt.');
  const temple = get('temples',item.temple);
  if (kind==='suggestions' && input.status==='approved') {
    if (temple[item.field] !== item.before && input.confirmCurrent !== temple[item.field]) fail('Hồ sơ đã thay đổi. Tải lại và xác nhận giá trị hiện tại.',409);
    const changes = item.field==='area' ? {area:item.value,areaSource:item.value ? item.source : ''} : {[item.field]:item.value};
    saveTemple({...temple,...changes,...templeSuggestionLocality(temple,item.field,item.value,normalize)});
  }
  return storeRecord(kind,{...item,status:input.status,note:clean(input.note,600),reviewedAt:now(),reviewedBy:user.name,previousValue:kind==='suggestions'?temple[item.field]:undefined});
}
async function api(req,res,url) {
  const route = url.pathname.split('/').slice(2).map(decodeURIComponent);
  const [section,id,action] = route;
  if (publicMode && section==='admin') fail('Không tìm thấy đường dẫn.',404);
  if (req.method === 'GET' && section === 'wards' && !id) return { wards: wardOptions(url.searchParams.get('province'),normalize) };
  if (req.method === 'GET' && section === 'temples' && !id) {
    const photos = url.searchParams.get('suggest') === '1' ? [] : all('photos');
    return directoryData(url.searchParams, all('temples'), photos, normalize, isPublic);
  }
  const current = session(req);
  const user = current.user;
  if (req.method === 'GET') {
    if (section==='session') {
      if (url.searchParams.get('public')==='1') return {user:publicUser(user)};
      return {user:publicUser(user),setup:!publicMode && !all('users').some(u=>u.role==='admin')};
    }
    if (section==='contributions') {
      if (!user) fail('Đăng nhập để xem đóng góp.',401);
      return db.prepare(contributionsForUser).all(user.id).map(({kind,body,name,title})=>{
        const item=JSON.parse(body);
        return {kind,temple:item.temple,name:name ?? undefined,label:item.field || title || undefined,
          text:item.text ?? item.value,status:item.status,note:item.note,created:item.created};
      });
    }
    if (section==='temples') {
      if (id) {
        const temple = get('temples',id);
        if (!isPublic(temple)) fail('Không tìm thấy chùa.',404);
        return templePageData(temple);
      }
    }
    if (section==='admin') {
      requireAdmin(user);
      if (id==='email-template') return get('settings',commentEmailTemplateId)?.template ?? defaultCommentEmail;
      if (id==='scriptures' && !action) return scriptureEntries(all('scriptures'));
      if (id==='information' && !action) return informationEntries(all('information').reverse());
      if (id==='information' && action==='media') {
        return informationMediaEntries(db.prepare(informationMediaSQL).all(),db.prepare(informationPublicPhotosSQL).all());
      }
      if (!['temples','suggestions','comments',...Object.keys(contentFields)].includes(id)) fail('Không tìm thấy mục quản trị.',404);
      return all(id).map(item=>{
        if (id==='temples') return {...item,...templeLocality(item,normalize)};
        if (id==='suggestions') return {...item,userId:undefined,current:get('temples',item.temple)?.[item.field]};
        if (id==='comments') return {...item,userId:undefined,targetTitle:get(item.kind,item.target)?.title};
        return item;
      });
    }
  }
  if (req.method==='POST') {
    if (req.headers.origin && (publicMode ? req.headers.origin!==origin : req.headers.origin!=='http://'+req.headers.host && req.headers.origin!=='https://'+req.headers.host)) fail('Nguồn yêu cầu không hợp lệ.',403);
    const photoUpload=section==='admin' && (id==='photos' || (id==='information' && action==='image'));
    if (section==='admin') requireAdmin(user);
    const input = await readJSON(req,photoUpload?6_000_000:undefined);
    if (section==='account') {
      if (id==='logout') {
        if (current.id) del('sessions',current.id);
        res.setHeader('Set-Cookie','pagoda='+cookieFlags+'; Max-Age=0');
        return {};
      }
      if (['setup','login','register'].includes(id)) return account(req,res,id,input);
    }
    if (section==='suggestions') {
      const temple = get('temples',input.temple);
      if (!isPublic(temple)) fail('Không tìm thấy chùa.',404);
      if (!suggestFields.includes(input.field)) fail('Trường góp ý không hợp lệ.');
      const value = input.value ?? '';
      const proposed=templeRecord({...temple,[input.field]:value,...templeSuggestionLocality(temple,input.field,value,normalize)},temple.id)[input.field];
      if (proposed===temple[input.field]) fail('Giá trị đề xuất trùng với thông tin hiện tại.');
      const {id,status}=storeRecord('suggestions',{id:randomUUID(),temple:temple.id,field:input.field,value:proposed,source:safeLink(clean(input.source)),before:temple[input.field],author:user?.name || 'Khách',userId:user?.id,status:'pending',created:now()});
      return {id,status};
    }
    if (section==='comments') {
      if (!['temples','posts','photos'].includes(input.kind)) fail('Loại bình luận không hợp lệ.');
      const target = get(input.kind,input.target);
      const temple = input.kind==='temples' ? target : target && get('temples',target.temple);
      if (!isPublic(target) || !isPublic(temple)) fail('Không tìm thấy nội dung.',404);
      const {parentId}=input;
      if (parentId!==undefined) {
        const parent=typeof parentId==='string' && get('comments',parentId);
        if (!canReplyToComment(parent,input.kind,target.id,temple.id)) fail('Không tìm thấy bình luận để trả lời.',404);
      }
      const author = commentAuthor(input, user, fail);
      const text = needed(clean(input.text,1800),'Nhập bình luận.');
      if (!user) {
        const clientIP = req.headers['cf-connecting-ip'];
        limitGuestComments(publicMode && typeof clientIP === 'string' && isIP(clientIP) ? clientIP : req.socket.remoteAddress, fail);
      }
      const {id,status}=storeRecord('comments',{id:randomUUID(),temple:temple.id,kind:input.kind,target:target.id,parentId,text,...author,status:'pending',created:now()});
      return {id,status};
    }
    if (section==='admin') {
      if (id==='information' && action==='image') return transaction(()=>{
        const url=saveImage(input.upload,informationImagePrefix);
        put('information-media',{id:url,url,name:clean(input.name,180)});
        return {url};
      });
      if (id==='information' && !action) {
        return transaction(() => {
          const previous = typeof input.id === 'string' ? get('information', input.id) : null;
          const item = prepareInformation(input, previous, fail);
          const saved = db.prepare(informationWriteSQL).run(item.slug, item.id, JSON.stringify(item), previous?.revision ?? 0);
          if (!saved.changes) fail('Đường dẫn đã được sử dụng hoặc bài viết vừa thay đổi. Hãy kiểm tra lại trước khi lưu.',409);
          return informationEntries([item])[0];
        });
      }
      if (id==='scriptures' && !action) {
        return transaction(() => {
          const previous = typeof input.id === 'string' ? get('scriptures', input.id) : null;
          const item = prepareScripture(input, previous, slug, fail);
          const saved = db.prepare(scriptureWriteSQL).run(item.id, JSON.stringify(item), previous?.revision ?? 0);
          if (!saved.changes) fail('Bài kinh vừa được thay đổi. Hãy tải lại danh sách trước khi sửa.', 409);
          return scriptureEntries([item]).find(entry => entry.id === item.id);
        });
      }
      if (id==='email-template') {
        const template = validateCommentEmail(input,fail);
        put('settings',{id:commentEmailTemplateId,template});
        return template;
      }
      if (id==='temples' && action==='import') {
        if (!Array.isArray(input.rows) || !input.rows.length || input.rows.length>500) fail('Mỗi lần nhập từ 1 đến 500 hồ sơ.');
        return transaction(()=>({ count:input.rows.map((row,index)=>{
          try { return saveTemple({...row,id:undefined,revision:undefined,visibility:input.visibility ?? row.visibility}); }
          catch(error) { fail('Dòng '+(index+2)+' — '+error.message,error.status); }
        }).length }),input.preview===true);
      }
      if (id==='temples') return transaction(()=>saveTemple(input));
      if (Object.hasOwn(contentFields,id)) return transaction(()=>saveContent(id,input));
      if (['suggestions','comments'].includes(id)) {
        const item = transaction(()=>review(id,input,user));
        if (id === 'comments' && item.status === 'approved' && item.email) {
          const visible = isPublic(get('temples',item.temple)) && isPublic(get(item.kind,item.target));
          const template = get('settings',commentEmailTemplateId)?.template;
          item.emailStatus = await notifyCommentApproval(item, process.env, visible, template);
          put('comments',item);
        }
        return item;
      }
    }
  }
  fail('Không tìm thấy đường dẫn.',404);
}

const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.avif':'image/avif','.txt':'text/plain; charset=utf-8','.json':'application/json','.woff2':'font/woff2'};
function describePage(html,title,description) {
  return html.replace(/<title>.*?<\/title>/,()=>'<title>'+escapeHTML(title)+' | Chùa Việt</title>')
    .replace(/name="description" content="[^"]*"/,()=> 'name="description" content="'+escapeHTML(description)+'"');
}
function replaceMain(html,content) {
  return html.replace(/(<main\b[^>]*>).*?(<\/main>)/s,(_,open,close)=>open+content+close);
}
function publicOrigin() {
  try {
    const configured=new URL(process.env.PAGODA_PUBLIC_ORIGIN);
    if (configured.protocol==='https:' && !configured.username && !configured.password) return configured.origin;
  } catch {}
}
function publicPosts(temple) {
  return all('posts').filter(post=>post.temple===temple.id && isPublic(post));
}
function postComments(temple) {
  return all('comments').filter(comment=>comment.temple===temple.id && comment.kind==='posts' && comment.status==='approved');
}
function articleHead({title,description,canonical,image,schema}) {
  return '<meta property="og:type" content="article"><meta property="og:title" content="'+escapeHTML(title)+'"><meta property="og:description" content="'+escapeHTML(description)+'">'+
    (canonical?'<link rel="canonical" href="'+escapeHTML(canonical)+'"><meta property="og:url" content="'+escapeHTML(canonical)+'">':'')+
    (image?'<meta property="og:image" content="'+escapeHTML(image)+'">':'')+
    '<script type="application/ld+json">'+JSON.stringify(schema).replace(/</g,'\\u003c')+'</script>';
}
function templePageData(temple) {
  const id = temple.id;
  const data = Object.fromEntries(Object.keys(contentFields).map(kind=>[kind,all(kind).filter(r=>r.temple===id && isPublic(r))]));
  const targets={temples:new Set([id]),posts:new Set(data.posts.map(item=>item.id)),photos:new Set(data.photos.map(item=>item.id))};
  const comments = all('comments').filter(c=>c.temple===id && c.status==='approved' && targets[c.kind]?.has(c.target)).map(({id,target,kind,text,author,created,parentId})=>({id,target,kind,text,author,created,parentId}));
  return {temple:{...temple,...templeLocality(temple,normalize)},...data,comments,guide:get('guides',id) ?? templeGuidesData[id] ?? null};
}

function renderGuidePage(html,data) {
  const {temple,posts,events,photos,stays,comments}=data;
  const guide=renderTempleGuide(temple,'',photos,data.guide);
  const sortedEvents=[...events].sort((a,b)=>startOf(a)-startOf(b));
  const photo=selectTempleCover(photos);
  const article=renderTempleDetail({temple,cover:photo,overview:renderTempleOverview(temple,guide,stays,photos,comments,data.guide),nextEvent:renderNextTempleEvent(sortedEvents),fallbackPosts:posts.length?renderPostCards(temple,posts,comments):''});
  if (!guide) {
    const described=describePage(html,temple.name,(temple.description || [temple.address || temple.ward,temple.province].filter(Boolean).join(', ')).slice(0,160));
    return replaceMain(described,article);
  }
  const {title,description,modified}=getTempleGuideMeta(temple,data.guide);
  const origin=publicOrigin();
  const canonical=origin?origin+'/chua/'+temple.id:undefined;
  const image=origin && photo?new URL(photo.url,origin).href:undefined;
  const schema={
    '@context':'https://schema.org','@type':'Article',headline:title,description,dateModified:modified,inLanguage:'vi',
    author:{'@type':'Organization',name:'Chùa Việt',url:origin},image,mainEntityOfPage:canonical,
    about:{'@type':'TouristAttraction',name:temple.name,address:temple.address,url:canonical,
      geo:Number.isFinite(temple.lat) && Number.isFinite(temple.lng)?{'@type':'GeoCoordinates',latitude:temple.lat,longitude:temple.lng}:undefined}
  };
  const head=articleHead({title,description,canonical,image,schema});
  return replaceMain(describePage(html,title,description).replace('</head>',()=>head+'</head>'),article);
}
function renderArticlePage(html,temple,post) {
  const origin=publicOrigin();
  const href=postPath(temple.id,post.id);
  const canonical=origin?origin+href:undefined;
  const image=post.image && (origin?new URL(post.image,origin).href:post.image.startsWith('https://')?post.image:undefined);
  const description=excerpt(post,155);
  const schema={
    '@context':'https://schema.org','@type':'Article',headline:post.title,description,inLanguage:'vi',image:image||undefined,
    author:{'@type':'Organization',name:'Chùa Việt',url:origin},
    datePublished:post.publishedAt || (!isHistorical(post)?post.date || undefined:undefined),
    dateModified:post.updatedAt,mainEntityOfPage:canonical,
    about:{'@type':'Place',name:temple.name,url:origin?origin+'/chua/'+temple.id:undefined}
  };
  const photo=post.image && all('photos').find(item=>item.temple===temple.id && item.url===post.image && isPublic(item));
  const article=renderPostArticle(temple,post,{
    related:publicPosts(temple).filter(item=>item.id!==post.id),photo,
    comments:postComments(temple).filter(item=>item.target===post.id)
  });
  const head=articleHead({title:post.title,description,canonical,image,schema});
  return replaceMain(describePage(html,post.title,description).replace('</head>',()=>head+'</head>'),article)
    .replace(/<link rel="stylesheet" href="\/leaflet\.css">\s*|<script src="\/leaflet\.js" defer><\/script>\s*/g,'');
}
function renderLegalPage(html,page) {
  const email=process.env.PAGODA_CONTACT_EMAIL?.trim();
  const contact = email && /^[\w.+-]+@[\w.-]+\.[a-z]+$/i.test(email)
    ? '<p>Liên hệ <a class="text-link" href="mailto:'+escapeHTML(email)+'">'+escapeHTML(email)+'</a>.</p>'
    : '<p>Với bản chạy tại máy, hãy liên hệ trực tiếp người quản trị bản cài đặt.</p>';
  const sections=page.sections.map(([heading,body])=>'<section><h2>'+escapeHTML(heading)+'</h2><p>'+escapeHTML(body)+'</p></section>').join('');
  const article='<article class="wrap content legal-page"><h1>'+escapeHTML(page.title)+'</h1><p class="tag">Cập nhật ngày <time datetime="2026-11-23">23/11/2026</time></p>'+sections+'<section><h2>Liên hệ</h2>'+contact+'</section></article>';
  return describePage(html,page.title,page.description).replace(/(<main\b[^>]*>).*?(<\/main>)/s,(_,open,close)=>open+article+close);
}
async function sendNotFound(req, res) {
  const response = notFoundResponse(req.method);
  const body = await response.text();
  res.writeHead(response.status, Object.fromEntries(response.headers)).end(body);
}

const server = createServer(async (req,res)=>{
  let url;
  try {
    url = new URL(req.url,'http://localhost');
    if (publicMode) {
      if (req.headers.host!==publicHost) fail('Không tìm thấy đường dẫn.',404);
      if (req.headers['x-forwarded-proto']==='http') {
        const target=new URL(origin);
        target.pathname=url.pathname;
        target.search=url.search;
        res.writeHead(308,{Location:target.href}).end();
        return;
      }
      if (/^\/quan-tri\/?$/.test(url.pathname)) {
        res.setHeader('X-Robots-Tag','noindex');
        fail('Không tìm thấy đường dẫn.',404);
      }
    }
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options','SAMEORIGIN');
    const redirectPath = ['GET', 'HEAD'].includes(req.method) && publicRedirectPath(url.pathname);
    if (redirectPath) {
      res.writeHead(301, { Location: redirectPath + url.search }).end();
      return;
    }
    if (/^\/tu-tap\/index(?:\.html)?$/.test(url.pathname)) {
      res.writeHead(307, { Location: '/tu-tap/' + url.search }).end();
      return;
    }
    if (url.pathname === '/api/tu-tap/bai-tung') {
      if (!['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(405, { Allow: 'GET, HEAD' }).end();
        return;
      }
      const catalog = await practiceCatalog(() => get('practice', 'scriptures'));
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(req.method === 'HEAD' ? undefined : JSON.stringify(catalog));
      return;
    }
    const practiceFile = url.pathname === '/tu-tap/' ? 'index.html'
      : /^\/tu-tap\/(?:am-thanh\/)?([a-z-]+(?:-v1)?\.(?:js|css|mp3|webp))$/.exec(url.pathname)?.[1];
    if (practiceFile) {
      if (!['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(405, { Allow: 'GET, HEAD' }).end();
        return;
      }
      const type = extname(practiceFile);
      const bytes = await readFile(resolve(root, 'public', 'tu-tap', practiceFile))
        .catch(() => fail('Không tìm thấy tệp.', 404));
      res.setHeader('Content-Type', type === '.mp3' ? 'audio/mpeg' : mime[type]);
      res.end(req.method === 'HEAD' ? undefined : bytes);
      return;
    }
    if (url.pathname.startsWith('/api/')) {
      res.setHeader('Content-Type','application/json; charset=utf-8');
      res.setHeader('Cache-Control','no-store');
      res.end(JSON.stringify(await api(req,res,url)));
      return;
    }
    if (!['GET','HEAD'].includes(req.method)) fail('Phương thức không hỗ trợ.',405);
    const informationImage=informationImagePath.exec(url.pathname);
    if (informationImage) {
      const visible = db.prepare(informationImagePublishedSQL).get(url.pathname);
      if (!visible && session(req).user?.role!=='admin') fail('Không tìm thấy ảnh.',404);
      const image=db.prepare('SELECT mime,bytes FROM images WHERE id=?').get(informationImagePrefix + informationImage[1]);
      if (!image) fail('Không tìm thấy ảnh.',404);
      res.setHeader('Content-Type',image.mime);
      res.setHeader('Cache-Control', visible?'no-cache':'private, no-store');
      res.end(req.method==='HEAD'?undefined:image.bytes);
      return;
    }
    const asset=imageId(url.pathname);
    if (asset) {
      const photo=all('photos').find(p=>p.url===url.pathname);
      const image=photo && db.prepare('SELECT mime,bytes FROM images WHERE id=?').get(asset);
      if (!image || ((!isPublic(photo) || !isPublic(get('temples',photo.temple))) && session(req).user?.role!=='admin')) fail('Không tìm thấy ảnh.',404);
      res.setHeader('Content-Type',image.mime);
      res.setHeader('Cache-Control','no-cache');
      res.end(req.method==='HEAD'?undefined:image.bytes);
      return;
    }
    const legal=Object.hasOwn(legalPages,url.pathname.replace(/\/$/,'')) && legalPages[url.pathname.replace(/\/$/,'')];
    const scripturePage=url.pathname.replace(/\/$/,'')===scriptureLibrary.path;
    const scriptureArticle=scriptureArticleRoute.exec(url.pathname);
    const information=informationRoute.exec(url.pathname);
    const articleRoute=/^\/chua\/([a-z0-9-]+)\/bai-viet\/([a-z0-9-]+)\/?$/.exec(url.pathname);
    const page = legal || scripturePage || scriptureArticle || information || articleRoute || /^\/(?:$|danh-sach\/?$|quan-tri\/?$|tai-khoan\/?$|chua\/[a-z0-9-]+\/?$)/.test(url.pathname);
    const file = page ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
    const optimizedImage=/^temple-images\/[\w.-]+\.[a-f0-9]{16}\.webp$/.test(file);
    const bundledAsset = /^(?:home-banner\/(?:gpu\.js|banner-(?:forest|statue)(?:-[a-z0-9]+)*\.(?:avif|webp))|vendor\/three\/three\.(?:core|module)\.min\.js|fonts\/[\w-]+\.woff2)$/.test(file);
    if ((!optimizedImage && !bundledAsset && !/^[\w.-]+$/.test(file)) || !mime[extname(file)]) fail('Không tìm thấy tệp.',404);
    let bytes = await readFile(resolve(root,'public',file)).catch(()=>fail('Không tìm thấy tệp.',404));
    let canonicalPath;
    if (isDirectoryPath(url.pathname)) bytes=renderDirectoryShell(bytes.toString(),url,normalize);
    else if (information) {
      const [, id] = information;
      if (id) {
        const row = db.prepare(informationArticleSQL).get(id);
        const item = row ? JSON.parse(row.body) : initialInformationArticle(id);
        if (item?.visibility !== 'published') return await sendNotFound(req, res);
        const article = informationArticle(item);
        if (url.pathname !== article.path) {
          res.writeHead(301,{Location:article.path + url.search,'Cache-Control':'no-store'}).end();
          return;
        }
        bytes=replaceMain(describePage(bytes.toString(),article.title,article.description),article.content);
        bytes=bytes.replace('</head>',()=>scriptureArticleMetadata(origin, article)+'</head>');
      } else {
        const records = db.prepare(informationListingSQL).all().map(row => JSON.parse(row.body));
        const index = informationIndex(records, url.searchParams.get('trang'));
        if (!index) return await sendNotFound(req, res);
        canonicalPath = index.href;
        bytes=replaceMain(describePage(bytes.toString(),index.title,informationPage.description),index.content);
      }
      bytes=bytes.replace('<a href="/thong-tin">', '<a href="/thong-tin" aria-current="'+(id?'true':'page')+'">');
      res.setHeader('Cache-Control','no-cache');
    }
    else if (scripturePage) {
      const records = db.prepare(scriptureListingSQL).all().map(row => JSON.parse(row.body));
      bytes=replaceMain(describePage(bytes.toString(),scriptureLibrary.title,scriptureLibrary.description),renderScriptureLibrary(records));
      res.setHeader('Cache-Control','no-cache');
    }
    else if (scriptureArticle) {
      const [, id] = scriptureArticle;
      if (url.pathname === greatCompassionArticle.path) {
        bytes=replaceMain(describePage(bytes.toString(),greatCompassionArticle.title,greatCompassionArticle.description),renderGreatCompassionArticle());
        bytes=bytes.replace('</head>',()=>scriptureArticleMetadata(origin, greatCompassionArticle)+'</head>');
      } else {
        const item = get('scriptures', id);
        if (item?.visibility !== 'published' || !item.body) return await sendNotFound(req, res);
        const path = scriptureLibrary.path + '/' + item.id;
        if (url.pathname !== path) {
          res.writeHead(301,{Location:path + url.search}).end();
          return;
        }
        const description = item.summary || item.body.slice(0, 160).replace(/\s+/g, ' ');
        bytes=replaceMain(describePage(bytes.toString(),item.title,description),renderScriptureArticle(item));
        bytes=bytes.replace('</head>',()=>scriptureArticleMetadata(origin, {...item,path,description})+'</head>');
      }
      res.setHeader('Cache-Control','no-cache');
    }
    else if (legal) bytes=renderLegalPage(bytes.toString(),legal);
    else if (articleRoute) {
      const [,requestedId,postId]=articleRoute;
      const templeId=canonicalTempleId(requestedId);
      const temple=get('temples',templeId);
      const post=get('posts',postId);
      if (!isPublic(temple) || !isPublic(post) || post.temple!==templeId) {
        return await sendNotFound(req, res);
      } else if (templeId!==requestedId || url.pathname.endsWith('/')) {
        res.writeHead(301,{Location:postPath(templeId,postId)+url.search}).end();
        return;
      } else bytes=renderArticlePage(bytes.toString(),temple,post);
    }
    else if (page) {
      const requestedId=/^\/chua\/([a-z0-9-]+)/.exec(url.pathname)?.[1];
      if (requestedId) {
        const templeId=canonicalTempleId(requestedId);
        const temple=get('temples',templeId);
        if (!isPublic(temple)) return await sendNotFound(req, res);
        if (templeId!==requestedId || url.pathname.endsWith('/')) {
          res.writeHead(301,{Location:'/chua/'+templeId+url.search}).end();
          return;
        }
        const data=templePageData(temple);
        const initialData=JSON.stringify(data).replace(/</g,'\\u003c');
        bytes=renderGuidePage(bytes.toString(),data).replace('</body>',()=>
          '<script type="application/json" id="temple-data">'+initialData+'</script></body>');
      } else if (/^\/(?:quan-tri|tai-khoan)/.test(url.pathname)) {
        res.setHeader('X-Robots-Tag','noindex');
        if (/^\/quan-tri\/?$/.test(url.pathname)) bytes=withoutHeaderAccount(bytes.toString());
      }
    }
    if (page) bytes=addPublicCanonical(bytes.toString(),url.pathname,origin,canonicalPath);
    res.setHeader('Content-Type',mime[extname(file)]);
    if (optimizedImage) res.setHeader('Cache-Control','public, max-age=31536000, immutable');
    res.end(req.method==='HEAD'?undefined:bytes);
  } catch (error) {
    if (error.status === 404 && url && (!publicMode || req.headers.host === publicHost)
        && isPageNavigation(req.method, url.pathname, req.headers.accept)) {
      await sendNotFound(req, res);
      return;
    }
    res.statusCode = error.status || 500;
    if (!error.status) console.error(error);
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.end(JSON.stringify({error:error.status?error.message:'Có lỗi khi xử lý yêu cầu.'}));
  }
});
const port = Number(process.env.PORT || 8095);
server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port));
