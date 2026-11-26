const page = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>Không tìm thấy trang | Chùa Việt</title>
  <link rel="icon" href="/favicon.png" type="image/png">
  <link rel="stylesheet" href="/style.css">
  <link rel="stylesheet" href="/404.css">
</head>
<body>
  <header class="site-header">
    <div class="wrap topbar">
      <a class="brand" href="/" aria-label="Chùa Việt – Trang chủ">
        <img class="brand-logo" src="/logo-ngang.png" alt="" height="46">
      </a>
    </div>
  </header>
  <main class="wrap not-found">
    <div class="not-found-stage">
      <span class="not-found-number">404</span>
      <img class="not-found-monk" src="/chu-tieu-404-nhay.webp" width="487" height="650" alt="Chú tiểu chắp tay" fetchpriority="high">
    </div>
    <div class="not-found-copy">
      <h1>Không tìm thấy trang</h1>
      <p class="not-found-message">Đường dẫn có thể đã thay đổi. Bạn có thể về trang chủ hoặc tìm chùa trong danh bạ.</p>
      <div class="not-found-actions">
        <a class="btn primary" href="/">Về trang chủ</a>
        <a class="btn" href="/danh-sach">Danh sách chùa</a>
      </div>
    </div>
  </main>
</body>
</html>`;

export function isPageNavigation(method, pathname, accept = '') {
  if (method !== 'GET' && method !== 'HEAD') return false;
  if (/^\/(?:api|anh)(?:\/|$)/.test(pathname)) return false;
  if (/\btext\/html\b/i.test(accept)) return true;
  return (!accept || accept === '*/*') && !/\.[^/]+\/?$/.test(pathname);
}

export function notFoundResponse(method) {
  return new Response(method === 'HEAD' ? null : page, {
    status: 404,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Robots-Tag': 'noindex',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'X-Frame-Options': 'SAMEORIGIN'
    }
  });
}
