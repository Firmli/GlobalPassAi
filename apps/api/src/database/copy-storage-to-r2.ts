import { readdir, readFile } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import { env } from '../config/env';
import { R2StorageService } from '../cases/storage.service';

/**
 * One-off: copies the files in STORAGE_DIR into the R2 bucket under the same keys, so nothing in the database changes.
 * Needs the R2_* settings. Safe to run again: a file already there is written again with the same bytes.
 * Run it, switch STORAGE_DRIVER to r2, restart the API, then keep the local folder as a backup until you are sure.
 */
async function* walk(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}

async function main(): Promise<void> {
  const settings = env();
  if (!settings.R2_BUCKET || !settings.R2_ACCESS_KEY_ID || !settings.R2_SECRET_ACCESS_KEY) throw new Error('Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET first.');
  const root = resolve(settings.STORAGE_DIR);
  const r2 = new R2StorageService();
  let copied = 0;
  for await (const file of walk(root)) {
    const key = relative(root, file).split(sep).join('/');
    await r2.putAt(key, await readFile(file));
    copied += 1;
    if (copied % 25 === 0) console.log(`${copied} files copied`);
  }
  console.log(`Done: ${copied} files copied from ${root} to bucket ${settings.R2_BUCKET}.`);
}

main().catch((err) => { console.error(err instanceof Error ? err.message : err); process.exit(1); });
