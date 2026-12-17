import { enqueueDbTask } from '@/lib/db/queue';
import { getDb } from '@/lib/db/schema';

export async function getScanMeta(key: string): Promise<string | null> {
  return enqueueDbTask(async () => {
    const db = await getDb();
    const row = await db.getFirstAsync<{ value: string }>(
      'SELECT value FROM scanMeta WHERE key = ?',
      key,
    );
    return row?.value ?? null;
  });
}

export async function setScanMeta(key: string, value: string): Promise<void> {
  await enqueueDbTask(async () => {
    const db = await getDb();
    await db.runAsync(
      'INSERT INTO scanMeta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      key,
      value,
    );
  });
}
