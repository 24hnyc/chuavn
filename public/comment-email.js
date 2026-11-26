export const commentEmailLimits = { subject: 150, message: 5000, signature: 400 };

export const defaultCommentEmail = {
  subject: 'Bình luận của bạn đã được duyệt | Chùa Việt',
  message: 'Bình luận bạn gửi đã được duyệt trên Chùa Việt.',
  signature: ''
};

export function commentEmailText(template, commentUrl, commentText = '') {
  return [
    template.message.trim(),
    commentText && `Nội dung bình luận:\n${commentText}`,
    `Xem bình luận tại ${commentUrl}`,
    template.signature.trim(),
    'Nếu bạn không gửi bình luận này, bạn có thể bỏ qua email.'
  ].filter(Boolean).join('\n\n');
}
