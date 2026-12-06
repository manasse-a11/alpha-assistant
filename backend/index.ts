import { db, router, json, error } from '@appdeploy/sdk';
import { alphaRoutes, createUserNotification } from './alpha';

import {
  notifySubscribers,
  realtimeSubscriptionRoutes,
} from './realtime-subscribers';

type ReminderQueueRecord = { userId: string; taskId: string; title: string; remindAt: number; createdAt: number; notifiedAt?: number };

export async function dueReminderHandler(_event: { type: 'cron'; name: string; invocationId: string; scheduledTime: string; invokedTime: string }) {
  const page = await db.list<ReminderQueueRecord>('alpha_reminder_queue', { limit: 200 });
  const now = Date.now();
  const due = page.items.filter(item => !item.notifiedAt && item.remindAt <= now);
  for (const item of due) {
    const { id, ...record } = item;
    const [claimed] = await db.update('alpha_reminder_queue', [{ id, record: { ...record, notifiedAt: now } }]);
    if (!claimed) continue;
    await createUserNotification(item.userId, 'Mission reminder', item.title);
  }
  return { statusCode: 200 };
}

export const handler = router({
  'GET /api/_healthcheck': [async () => json({ message: 'Success' })],

  ...realtimeSubscriptionRoutes,
  ...alphaRoutes,
});
