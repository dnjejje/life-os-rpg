const CACHE_NAME = "life-os-rpg-v1";
const APP_SHELL = ["/", "/manifest.webmanifest", "/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => cached || caches.match("/"));

      return cached || network;
    })
  );
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "Life OS",
    body: "A reminder is ready.",
    url: "/"
  };

  if (event.data) {
    try {
      payload = { ...payload, ...event.data.json() };
    } catch {
      payload.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icon.svg",
      badge: "/icon.svg",
      tag: payload.tag || "life-os-reminder",
      renotify: false,
      data: { url: payload.url || "/" },
      vibrate: payload.vibration === false ? undefined : [60, 30, 60],
      silent: payload.sound === false
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((client) => client.url.includes(self.location.origin));
      if (existing) {
        existing.focus();
        existing.navigate(targetUrl);
        return;
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type !== "SCHEDULE_LOCAL_REMINDER") {
    return;
  }

  const reminder = event.data.reminder;
  const delay = Math.max(0, new Date(reminder.fireAt).getTime() - Date.now());
  setTimeout(() => {
    self.registration.showNotification(reminder.title || "Life OS", {
      body: reminder.body || "A reminder is ready.",
      icon: "/icon.svg",
      badge: "/icon.svg",
      tag: reminder.tag || `life-os-local-${Date.now()}`,
      data: { url: reminder.url || "/" },
      vibrate: reminder.vibration === false ? undefined : [60, 30, 60],
      silent: reminder.sound === false
    });
  }, delay);
});
