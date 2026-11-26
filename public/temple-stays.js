import { escapeHTML as E } from './temple-guide.js';

const number = new Intl.NumberFormat('vi-VN',{maximumFractionDigits:1});

function distanceKm(a,b) {
  if (![a.lat,a.lng,b.lat,b.lng].every(Number.isFinite)) return null;
  const radians = Math.PI/180;
  const deltaLat = (b.lat-a.lat)*radians;
  const deltaLng = (b.lng-a.lng)*radians;
  const arc = Math.sin(deltaLat/2)**2 + Math.cos(a.lat*radians)*Math.cos(b.lat*radians)*Math.sin(deltaLng/2)**2;
  return 6371*2*Math.asin(Math.sqrt(Math.min(1,arc)));
}

function rows(stays) {
  return '<ul class="stay-list">'+stays.map(({title,stayAddress,distance,affiliateUrl})=>{
    const measure = distance===null ? '' : distance<1 ? number.format(Math.round(distance*1000/10)*10)+' m' : number.format(distance)+' km';
    return '<li class="stay-item"><div><strong>'+E(title)+'</strong>'+
      (measure?'<span class="stay-distance">Cách chùa '+E(measure)+' theo đường chim bay</span>':'')+
      (stayAddress?'<span class="stay-address">'+E(stayAddress)+'</span>':'')+'</div>'+
      '<a class="btn quiet stay-book" href="'+E(affiliateUrl)+'" target="_blank" rel="sponsored noopener" aria-label="Xem giá và đặt phòng tại '+E(title)+'">Xem giá &amp; đặt phòng</a></li>';
  }).join('')+'</ul>';
}

export function renderTempleStays(temple, stays) {
  const ordered = stays.filter(stay=>/^https:\/\//i.test(stay.affiliateUrl))
    .map(stay=>({...stay,distance:distanceKm(temple,stay)}))
    .sort((a,b)=>a.stayOrder-b.stayOrder || (a.distance??Infinity)-(b.distance??Infinity) || a.title.localeCompare(b.title,'vi'))
    .slice(0,5);
  if (!ordered.length) return {inline:'',sidebar:''};

  const disclosure = '<p class="stay-disclosure">Chùa Việt có thể nhận hoa hồng nếu bạn đặt qua các liên kết này.</p>';
  const title = '<h3>Chỗ nghỉ gần chùa</h3>';
  const extra = ordered.length>3 ? '<details class="stay-more"><summary>Xem thêm chỗ nghỉ</summary>'+rows(ordered.slice(3))+'</details>' : '';
  return {
    inline:'<section class="stay-panel stay-inline" aria-label="Chỗ nghỉ gần chùa">'+title+rows(ordered.slice(0,3))+extra+disclosure+'</section>',
    sidebar:'<section class="card stay-panel stay-sidebar" aria-label="Chỗ nghỉ gần chùa">'+title+rows(ordered)+disclosure+'</section>'
  };
}
