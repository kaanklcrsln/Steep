import * as Notifications from 'expo-notifications';
import type { Notifier } from './types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export const notifier: Notifier = {
  async permission() {
    const p = await Notifications.getPermissionsAsync();
    return p.granted ? 'granted' : p.canAskAgain ? 'unknown' : 'denied';
  },
  async request() {
    const p = await Notifications.requestPermissionsAsync();
    return p.granted ? 'granted' : 'denied';
  },
  async schedule(id, at, title, body) {
    await this.cancel(id);
    if (at <= Date.now()) return;
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at) },
    });
  },
  async cancel(id) {
    await Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
  },
};
