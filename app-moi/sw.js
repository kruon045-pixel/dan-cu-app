/* Dân cư — trang/mã luôn lấy bản mới nhất từ mạng, bộ nhớ đệm chỉ dự
   phòng khi mất mạng. Ảnh/icon lấy từ bộ nhớ đệm (v199), không gọi mạng lại,
   để không chớp/pop-in mỗi lần mở app hay chuyển tab.
   Không ghim số phiên bản vào đường mở app. */
'use strict';
var CACHE = 'dan-cu-fallback';
/* v288: VNeID ma tran nen du 5 cot khong cuon ngang + bam ten mo bang tich; v287: Gon thap theo noi dung, canh bao tam giac dac ro net; v286: viên trắng Quản lý bao dấu +; v285: an toàn (jsArg chống thoát chuỗi onclick, ảnh chỉ data URL,
   API mật khẩu gửi POST) ở index.html; qrcode.js nạp lười khi vào SOS nên precache sẵn ở đây để
   mất mạng vẫn tạo được mã QR như trước. */
var PRECACHE = ['vneid-icon.jpg', 'sos-icon.jpg', 'quoc-huy-icon.png', 'qrcode.js', 'dvhc.js'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return c.addAll(PRECACHE); })
      .catch(function () {})
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  /* Trang app và mã nguồn: mạng trước, bỏ qua bộ nhớ đệm trình duyệt. */
  var isPage = req.mode === 'navigate' ||
    /\.(html|js|webmanifest)$/.test(url.pathname) || url.pathname.endsWith('/');
  if (isPage) {
    e.respondWith(
      fetch(req, { cache: 'no-store' }).then(function (res) {
        /* v282: chỉ lưu bản dự phòng khi phản hồi tốt — 304 (kiểm tra
           phiên bản bằng ETag) hay lỗi không được ghi đè bản cũ. */
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(req, { ignoreSearch: true });
      })
    );
    return;
  }
  /* Ảnh/icon: có trong bộ nhớ đệm thì dùng ngay, không gọi mạng nữa
     (icon đổi thì precache lúc cài service worker bản mới sẽ nạp lại). */
  if (/\.(jpg|jpeg|png|webp|gif|svg|ico)$/i.test(url.pathname)) {
    e.respondWith(
      caches.match(req, { ignoreSearch: true }).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res && res.ok) {
            var copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put(req, copy); });
          }
          return res;
        });
      })
    );
    return;
  }
  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true });
    })
  );
});
