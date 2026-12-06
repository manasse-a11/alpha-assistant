import { ai, db, error, json, notifications, requireAuth, secrets } from '@appdeploy/sdk';

type ChatMessage = {
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
};
type MemoryRecord = { content: string; category: string; createdAt: number };
type PreferenceProposal = {
  content: string;
  rationale: string;
  createdAt: number;
  status: 'pending';
};
type ApprovalRecord = {
  title: string;
  details: string;
  createdAt: number;
  status: 'pending' | 'approved' | 'rejected';
  decisionAt?: number;
};
type MissionRecord = { title: string; done: boolean; createdAt: number; updatedAt?: number; remindAt?: number; reminderId?: string; priority?: 'low' | 'normal' | 'high' | 'urgent'; project?: string };
type ReminderQueueRecord = { userId: string; taskId: string; title: string; remindAt: number; createdAt: number; notifiedAt?: number };
type UserNotification = { title: string; body: string; createdAt: number; readAt?: number };

function userTable(userId: string, suffix: string) {
  const safe = userId.replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 90);
  return 'alpha_' + suffix + '_' + safe;
}

export async function createUserNotification(userId: string, title: string, body: string) {
  const createdAt = Date.now();
  await db.add(userTable(userId, 'notifications'), [{ title, body, createdAt }]);
  try {
    await notifications.send({
      userIds: [userId],
      notification: { title, body, url: '/' },
      data: { kind: 'alpha-update' },
    });
  } catch {
    // The in-app inbox remains available if this device has not enabled push.
  }
}

function validHttpUrl(value: string) {
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) return false;
    return true;
  } catch {
    return false;
  }
}

function isComplexRequest(message: string) {
  return message.length > 650 ||
    /\b(analy[sz]e|compare|evaluate|debug|architect|strategy|strategic|step[- ]by[- ]step|trade[- ]offs|reason through|design a system|research plan|long[- ]term plan)\b/i.test(message);
}

async function groqReply(
  apiKey: string,
  system: string,
  messages: Array<{ role: 'user' | 'assistant'; content: string }>
) {
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'system', content: system }, ...messages],
      temperature: 0.55,
      max_tokens: 1100,
    }),
  });
  if (!response.ok) throw new Error('Groq request failed with status ' + response.status);
  const payload = await response.json() as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = payload.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('Groq returned an empty response.');
  return text;
}

export const alphaRoutes = {
  'GET /api/notifications': [
    requireAuth(),
    async ({ user }) => {
      const page = await db.list<UserNotification>(userTable(user!.userId, 'notifications'), { limit: 80 });
      const items = page.items.sort((a, b) => b.createdAt - a.createdAt);
      return json({ notifications: items, unreadCount: items.filter(item => !item.readAt).length });
    },
  ],
  'POST /api/notifications/:id/read': [
    requireAuth(),
    async ({ params, user }) => {
      const table = userTable(user!.userId, 'notifications');
      const [item] = await db.get<UserNotification>(table, [params.id], { consistent: true });
      if (!item) return error('Notification not found.', 404);
      if (!item.readAt) await db.update(table, [{ id: params.id, record: { ...item, readAt: Date.now() } }]);
      return json({ read: true });
    },
  ],
  'GET /api/tasks': [
    requireAuth(),
    async ({ user }) => {
      const page = await db.list<MissionRecord>(userTable(user!.userId, 'tasks'), { limit: 200 });
      return json({ tasks: page.items.sort((a, b) => b.createdAt - a.createdAt) });
    },
  ],
  'POST /api/tasks': [
    requireAuth(),
    async ({ body, user }) => {
      const input = body as { title?: string; remindAt?: string; priority?: string; project?: string } | null;
      const title = input?.title?.trim() || '';
      const priority = input?.priority || 'normal';
      const project = (input?.project || '').trim().slice(0, 60);
      if (!title || title.length > 300) return error('Mission title must contain 1–300 characters.', 400);
      if (!['low', 'normal', 'high', 'urgent'].includes(priority)) return error('Choose a valid mission priority.', 400);
      const createdAt = Date.now();
      const remindAt = input?.remindAt ? new Date(input.remindAt).getTime() : undefined;
      if (input?.remindAt && (!Number.isFinite(remindAt) || remindAt! <= createdAt || remindAt! > createdAt + 365 * 86400000))
        return error('Choose a reminder time in the future, within the next 12 months.', 400);
      const taskTable = userTable(user!.userId, 'tasks');
      const [id] = await db.add(taskTable, [{ title, done: false, createdAt, priority, ...(project ? { project } : {}), ...(remindAt ? { remindAt } : {}) }]);
      if (!id) return error('Mission could not be saved.', 500);
      let reminderId: string | undefined;
      if (remindAt) {
        const [queueId] = await db.add('alpha_reminder_queue', [{ userId: user!.userId, taskId: id, title, remindAt, createdAt }]);
        if (!queueId) {
          await db.delete(taskTable, [id]);
          return error('The reminder could not be scheduled. The mission was not saved.', 500);
        }
        reminderId = queueId;
        const updated = await db.update(taskTable, [{ id, record: { title, done: false, createdAt, priority, ...(project ? { project } : {}), remindAt, reminderId } }]);
        if (!updated[0]) {
          await db.delete('alpha_reminder_queue', [queueId]);
          await db.delete(taskTable, [id]);
          return error('The reminder could not be attached to the mission.', 500);
        }
      }
      await createUserNotification(user!.userId, 'New mission added', title);
      return json({ task: { id, title, done: false, createdAt, priority, ...(project ? { project } : {}), ...(remindAt ? { remindAt, reminderId } : {}) } }, 201);
    },
  ],
  'PUT /api/tasks/:id': [
    requireAuth(),
    async ({ body, params, user }) => {
      const input = body as { title?: string; priority?: string; project?: string } | null;
      const title = input?.title?.trim() || '';
      const priority = input?.priority || 'normal';
      const project = (input?.project || '').trim().slice(0, 60);
      if (!title || title.length > 300) return error('Mission title must contain 1–300 characters.', 400);
      if (!['low', 'normal', 'high', 'urgent'].includes(priority)) return error('Choose a valid mission priority.', 400);
      const table = userTable(user!.userId, 'tasks');
      const [task] = await db.get<MissionRecord>(table, [params.id], { consistent: true });
      if (!task) return error('Mission not found.', 404);
      const updatedTask: MissionRecord = { ...task, title, priority: priority as MissionRecord['priority'], ...(project ? { project } : { project: undefined }), updatedAt: Date.now() };
      const [updated] = await db.update(table, [{ id: params.id, record: updatedTask }]);
      if (!updated) return error('Mission could not be updated.', 500);
      if (task.reminderId) {
        const [reminder] = await db.get<ReminderQueueRecord>('alpha_reminder_queue', [task.reminderId], { consistent: true });
        if (reminder && !reminder.notifiedAt) {
          await db.update('alpha_reminder_queue', [{ id: task.reminderId, record: { ...reminder, title } }]);
        }
      }
      return json({ task: { id: params.id, ...updatedTask } });
    },
  ],
  'POST /api/tasks/:id/complete': [
    requireAuth(),
    async ({ body, params, user }) => {
      const done = (body as { done?: boolean } | null)?.done;
      if (typeof done !== 'boolean') return error('Mission status must be true or false.', 400);
      const table = userTable(user!.userId, 'tasks');
      const [task] = await db.get<MissionRecord>(table, [params.id], { consistent: true });
      if (!task) return error('Mission not found.', 404);
      await db.update(table, [{ id: params.id, record: { ...task, done, updatedAt: Date.now(), ...(done ? { reminderId: undefined, remindAt: undefined } : {}) } }]);
      if (done && task.reminderId) await db.delete('alpha_reminder_queue', [task.reminderId]);
      return json({ updated: true, done });
    },
  ],
  'DELETE /api/tasks/:id': [
    requireAuth(),
    async ({ params, user }) => {
      const taskTable = userTable(user!.userId, 'tasks');
      const [task] = await db.get<MissionRecord>(taskTable, [params.id], { consistent: true });