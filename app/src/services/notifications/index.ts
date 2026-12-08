import type { Notifier } from './types';

/**
 * Web: tarayıcı Notification API. Sekme açıkken zamanlayıcıyla çalışır;
 * sekme kapanınca bildirim gelmez (mobilde gerçek zamanlanmış bildirim kullanılır).
 */
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const supported = () => typeof window !== 'undefined' && 'Notification' in window;

export const notifier: Notifier = {
  async permission() {
    if (!supported()) return 'denied';
    return Notification.permission === 'default' ? 'unknown' : Notification.permission === 'granted' ? 'granted' : 'denied';
  },
  async request() {
    if (!supported()) return 'denied';
    const r = await Notification.requestPermission();
    return r === 'granted' ? 'granted' : 'denied';
  },
  async schedule(id, at, title, body) {
    await this.cancel(id);
    if (!supported() || Notification.permission !== 'granted') return;
    timers.set(id, setTimeout(() => {
      timers.delete(id);
      // Uygulama görünürken bildirim yerine oda içi geri bildirim kullanılıyor.
      if (document.visibilityState === 'visible' && document.hasFocus()) return;
      try { new Notification(title, { body, tag: id, silent: false }); } catch { /* bazı tarayıcılar sadece SW ile izin verir */ }
    }, Math.max(0, at - Date.now())));
  },
  async cancel(id) {
    const t = timers.get(id);
    if (t) clearTimeout(t);
    timers.delete(id);
  },
};
