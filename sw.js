/* دورك — service worker
   الكاش بيحفظ ملفات التطبيق بس (HTML/manifest/أيقونات) عشان يفتح من غير نت.
   مفيش أي بيانات مستخدم بتتخزن هنا: الأسماء والمبالغ في localStorage على الجهاز. */
const CACHE = "dorak-shell-v6";
const SHELL = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "./icon-180.png",
  "./icon-maskable-512.png", "./brand-lockup-light.png", "./brand-lockup-dark.png", "./iy-logo.jpg"];

const abs = (u) => new URL(u, self.registration.scope).href;

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    /* كل ملف لوحده: لو ملف واحد فشل تحميله، باقي التطبيق بيفضل متكاش وشغال أوفلاين */
    await Promise.all(SHELL.map(async (u) => {
      try {
        const res = await fetch(new Request(abs(u), { cache: "reload" }));
        if (res && res.ok) await cache.put(abs(u), res);
      } catch (err) { /* سيبها، هتتحاول في الفتحة الجاية */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  /* فتح التطبيق أو أي صفحة جواه: من الكاش الأول (مع تجاهل ?query) */
  if (req.mode === "navigate") {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = (await cache.match(req, { ignoreSearch: true })) ||
                  (await cache.match(abs("./index.html"))) ||
                  (await cache.match(abs("./")));
      if (hit) return hit;
      try { return await fetch(req); } catch (err) { return Response.error(); }
    })());
    return;
  }

  /* الملفات (أيقونات/شعار/أي أصل محلي): كاش أولًا، وبعدين الشبكة مع تخزين */
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === "basic") cache.put(req, res.clone()).catch(() => {});
      return res;
    } catch (err) {
      return Response.error();
    }
  })());
});

/* الضغط على الإشعار يفتح التطبيق أو يرجّعه للمقدمة */
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c) return c.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow("./");
    })
  );
});
