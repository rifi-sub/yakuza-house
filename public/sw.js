/* Service Worker para Yakuza House — Notificaciones Push Web del Reino */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      try {
        payload = { body: event.data.text() };
      } catch {
        payload = {};
      }
    }
  }

  const {
    title,
    body,
    url,
    tag,
    icon,
    badge,
    memberId,
    senderRole
  } = payload || {};

  const notificationTitle = title || 'Yakuza House';
  const notificationOptions = {
    body: body || 'Nuevo mensaje en el chat del Reino',
    icon: icon || '/yakuza-house-logo.png',
    badge: badge || '/yakuza-house-logo.png',
    tag: tag || 'kingdom-chat',
    renotify: true,
    vibrate: [150, 75, 150],
    data: {
      url: url || '/perfil?section=chat',
      memberId: memberId || null,
      senderRole: senderRole || null
    }
  };

  event.waitUntil(
    self.registration.showNotification(notificationTitle, notificationOptions)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const rawUrl = (event.notification.data && event.notification.data.url) || '/perfil?section=chat';
  let targetUrl = rawUrl;
  try {
    targetUrl = new URL(rawUrl, self.location.origin).href;
  } catch {
    targetUrl = `${self.location.origin}/perfil?section=chat`;
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      const sameOriginClient = windowClients.find((client) => {
        try {
          return new URL(client.url).origin === self.location.origin;
        } catch {
          return false;
        }
      });

      if (sameOriginClient) {
        if (typeof sameOriginClient.navigate === 'function') {
          return sameOriginClient
            .navigate(targetUrl)
            .then((navigatedClient) => (navigatedClient || sameOriginClient).focus())
            .catch(() => sameOriginClient.focus());
        }
        return sameOriginClient.focus();
      }

      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
