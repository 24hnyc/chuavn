export const stayFields = ['temple','title','stayAddress','lat','lng','stayOrder','affiliateUrl'];

export function validateStay(item, fail) {
  const {lat,lng,stayOrder,affiliateUrl} = item;
  if (Boolean(lat)!==Boolean(lng) || (lat && (!Number.isFinite(Number(lat)) || Math.abs(Number(lat))>90 || !Number.isFinite(Number(lng)) || Math.abs(Number(lng))>180))) {
    fail('Nhập đủ vĩ độ và kinh độ hợp lệ hoặc để trống cả hai.');
  }
  item.lat = lat ? Number(lat) : null;
  item.lng = lng ? Number(lng) : null;
  if (stayOrder && (!/^\d+$/.test(stayOrder) || Number(stayOrder)<1 || Number(stayOrder)>999)) fail('Thứ tự hiển thị phải từ 1 đến 999.');
  item.stayOrder = stayOrder ? Number(stayOrder) : 100;

  if (!affiliateUrl) {
    if (item.visibility==='published') fail('Thêm link affiliate trước khi công khai chỗ nghỉ.');
    return;
  }
  let target;
  try { target = new URL(affiliateUrl); } catch {}
  if (affiliateUrl.length>4096 || !/^https:\/\//i.test(affiliateUrl) || target?.protocol!=='https:' || target.username || target.password) fail('Link affiliate phải là địa chỉ HTTPS hợp lệ, tối đa 4.096 ký tự.');
}
