import { API_BASE, safeFetchJson } from '../config';

/**
 * Comprueba si el navegador soporta Service Workers, PushManager y Notificaciones Web.
 */
export function isPushSupported() {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

/**
 * Detecta si el usuario está en iOS (iPhone/iPad/iPod) fuera del modo PWA instalada.
 * En iOS Safari, las notificaciones Web Push solo funcionan cuando se añade a pantalla de inicio.
 */
export function isIosNonStandalone() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIos) return false;

  const isStandalone =
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches) ||
    Boolean(window.navigator.standalone);

  return !isStandalone;
}

/**
 * Convierte una clave pública VAPID en base64 URL-safe a Uint8Array para PushManager.subscribe.
 */
export function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Registra el Service Worker (/sw.js) y espera a que esté activo.
 */
export async function registerServiceWorker() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    throw new Error('Tu navegador no soporta Service Workers.');
  }
  await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  return navigator.serviceWorker.ready;
}

/**
 * Obtiene la suscripción Push existente sin forzar un registro nuevo.
 */
export async function getExistingPushSubscription() {
  if (!isPushSupported()) return null;
  try {
    const registration =
      (await navigator.serviceWorker.getRegistration('/sw.js')) ||
      (await navigator.serviceWorker.getRegistration());
    if (!registration) return null;
    return await registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

/**
 * Solicita permiso, registra el SW, obtiene la VAPID public key y guarda la suscripción en el backend.
 */
export async function subscribeToKingdomPush(token) {
  if (isIosNonStandalone()) {
    throw new Error(
      'En iPhone/iPad pulsa Compartir → "Añadir a pantalla de inicio" y abre la app desde allí para activar las notificaciones.'
    );
  }
  if (!isPushSupported()) {
    throw new Error('Las notificaciones push web no son compatibles con este navegador.');
  }
  if (!token) {
    throw new Error('Debes iniciar sesión para activar las notificaciones.');
  }

  if (Notification.permission === 'denied') {
    throw new Error(
      'El permiso de notificaciones está bloqueado en tu navegador. Actívalo en la configuración del sitio.'
    );
  }

  if (Notification.permission !== 'granted') {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      throw new Error('No se concedió permiso para mostrar notificaciones.');
    }
  }

  const registration = await registerServiceWorker();

  const vapidData = await safeFetchJson(`${API_BASE}/api/kingdom/push/vapid-public-key`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const publicKey = vapidData?.publicKey || vapidData?.vapidPublicKey;
  if (!publicKey) {
    throw new Error('El servidor no devolvió una clave VAPID pública válida.');
  }

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey)
    });
  }

  const response = await safeFetchJson(`${API_BASE}/api/kingdom/push/subscribe`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      subscription: subscription.toJSON ? subscription.toJSON() : subscription,
      userAgent: navigator.userAgent
    })
  });

  return { subscription, ...response };
}

/**
 * Cancela la suscripción push actual del navegador y notifica al backend.
 */
export async function unsubscribeFromKingdomPush(token) {
  const subscription = await getExistingPushSubscription();
  if (!subscription) {
    return { unsubscribed: true };
  }

  const endpoint = subscription.endpoint;
  if (token && endpoint) {
    await safeFetchJson(`${API_BASE}/api/kingdom/push/unsubscribe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ endpoint })
    }).catch(() => {});
  }

  await subscription.unsubscribe();
  return { unsubscribed: true, endpoint };
}

/**
 * Envía una notificación push de prueba al dispositivo actual desde el backend.
 */
export async function sendTestKingdomPush(token) {
  if (!token) {
    throw new Error('Debes iniciar sesión para probar las notificaciones.');
  }
  return safeFetchJson(`${API_BASE}/api/kingdom/push/test`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    }
  });
}
