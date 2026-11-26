import { escapeHTML as E } from './html.js';

export const startOf = event => Date.parse(event.allDay ? event.start+'T00:00:00+07:00':event.start+'+07:00');
export const endOf = event => Date.parse(event.allDay ? (event.end||event.start)+'T23:59:59+07:00':(event.end||event.start)+'+07:00');
export function eventStatus(event) {
  const now=Date.now();
  const start=startOf(event);
  if (now>endOf(event)) return !event.allDay && (!event.end || event.end===event.start) ? 'Đã qua giờ bắt đầu' : 'Đã kết thúc';
  if (now>=start) return 'Đang diễn ra';
  const minutes=Math.ceil((start-now)/60000);
  if (event.allDay) {
    const vnDate = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(now);
    return 'Còn '+Math.round((Date.parse(event.start)-Date.parse(vnDate))/86400000)+' ngày';
  }
  const days=Math.floor(minutes/1440);
  const hours=Math.floor((minutes%1440)/60);
  return 'Còn '+(days?days+' ngày '+hours+' giờ':hours?hours+' giờ '+minutes%60+' phút':minutes+' phút');
}
const fullDate = new Intl.DateTimeFormat('vi-VN',{weekday:'long',day:'numeric',month:'numeric',year:'numeric',timeZone:'Asia/Ho_Chi_Minh'});
const clock = new Intl.DateTimeFormat('vi-VN',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Ho_Chi_Minh'});
export function eventDate(event) {
  const first=fullDate.format(startOf(event));
  return event.end && event.start.slice(0,10)!==event.end.slice(0,10)?first+' – '+fullDate.format(endOf(event)):first;
}
export function eventClock(event) {
  if(event.allDay) return event.timeNote || 'Sự kiện theo ngày';
  const start=clock.format(startOf(event));
  if(!event.end || event.end===event.start) return start;
  return start+' – '+clock.format(endOf(event));
}
export function renderNextTempleEvent(events) {
  const next=events.find(event=>endOf(event)>=Date.now());
  return next?'<div class="notice event-feature"><div><b>'+E(next.title)+'</b><p class="tag">'+E(eventDate(next))+' · '+E(eventClock(next))+'</p></div><span class="event-status">'+E(eventStatus(next))+'</span></div>':'';
}
