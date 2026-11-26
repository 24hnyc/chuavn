import { postPath } from '../public/temple-post.js';
import { commentEmailLimits, commentEmailText, defaultCommentEmail } from '../public/comment-email.js';

export const commentEmailTemplateId = 'comment-email-template';

export function validateCommentEmail(input, fail) {
  const subject = typeof input?.subject === 'string' ? input.subject.trim() : '';
  const message = typeof input?.message === 'string' ? input.message.trim() : '';
  const signature = input?.signature ?? '';
  if (!subject || subject.length > commentEmailLimits.subject || /[\x00-\x1f\x7f\u2028\u2029]/.test(subject)) {
    fail(`Nhập tiêu đề một dòng, tối đa ${commentEmailLimits.subject} ký tự.`);
  }
  if (!message || message.length > commentEmailLimits.message) {
    fail(`Nhập lời nhắn, tối đa ${commentEmailLimits.message} ký tự.`);
  }
  if (typeof signature !== 'string' || signature.trim().length > commentEmailLimits.signature) {
    fail(`Chữ ký tối đa ${commentEmailLimits.signature} ký tự.`);
  }
  return { subject, message, signature: signature.trim() };
}

export function commentAuthor(input, user, fail) {
  if (user) return { author: user.name, userId: user.id };
  const author = typeof input.name === 'string' ? input.name.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim() : '';
  if (!author || author.length > 80) fail('Nhập tên hiển thị từ 1 đến 80 ký tự.');
  if (email.length > 254 || !/^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email)) {
    fail('Nhập địa chỉ email hợp lệ.');
  }
  return { author, email };
}

export function canReplyToComment(parent, kind, target, temple) {
  return parent?.status === 'approved' && !parent.parentId &&
    parent.kind === kind && parent.target === target && parent.temple === temple;
}

const guestLimits = new Map();
const guestWindow = 10 * 60 * 1000;

export function limitGuestComments(ip, fail) {
  const now = Date.now();
  for (const [key, slot] of guestLimits) {
    if (slot.expires > now) break;
    guestLimits.delete(key);
  }
  const key = ip || 'unknown';
  const slot = guestLimits.get(key);
  if (slot?.count >= 5 || (!slot && guestLimits.size >= 10000)) {
    fail('Bạn đã gửi nhiều bình luận. Vui lòng thử lại sau.', 429);
  }
  if (slot) slot.count++;
  else guestLimits.set(key, { count: 1, expires: now + guestWindow });
}

export async function notifyCommentApproval(comment, config, isVisible, template = defaultCommentEmail) {
  if (!isVisible) return 'unavailable';
  const key = config.RESEND_API_KEY?.trim();
  const from = config.PAGODA_MAIL_FROM?.trim();
  const origin = URL.parse(config.PAGODA_PUBLIC_ORIGIN ?? '');
  if (!key || !from || origin?.protocol !== 'https:') return 'not_configured';

  const templePath = `/chua/${encodeURIComponent(comment.temple)}`;
  const paths = {
    temples: templePath + '#gioi-thieu-binh-luan',
    posts: postPath(comment.temple, comment.target) + '#binh-luan',
    photos: `${templePath}?anh=${encodeURIComponent(comment.target)}#hinh-anh`
  };
  const path = paths[comment.kind];
  const url = new URL(path, origin.origin).href;
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `comment-approved/${comment.id}`
      },
      body: JSON.stringify({
        from, to: [comment.email], subject: template.subject,
        text: commentEmailText(template, url, comment.text)
      }),
      signal: AbortSignal.timeout(5000)
    });
    if (response.ok) return 'sent';
    console.warn('Resend rejected a comment notification', response.status);
  } catch {
    console.warn('Resend could not be reached for a comment notification');
  }
  return 'failed';
}
