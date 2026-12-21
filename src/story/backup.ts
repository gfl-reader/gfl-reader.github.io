import { exportProgress, importProgress } from './progress';
import { applyImportedSettings, settings } from './settings';

/** Downloads a JSON backup containing reading progress and reader settings. */
export function exportBackupData() {
  const payload = {
    app: 'GFL1 Reader',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: { ...settings },
    progress: JSON.parse(exportProgress()),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `gfl1-reader-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

/** Restores a previously exported progress/settings backup. */
export async function importBackupData(file: File): Promise<{ ok: boolean; message: string }> {
  try {
    const data = JSON.parse(await file.text());
    const progressJson = JSON.stringify(
      data.progress ?? { version: 1, stories: data.stories, lastStory: data.lastStory },
    );
    const ok = await importProgress(progressJson);
    if (!ok) {
      return { ok: false, message: 'That file is not a valid backup.' };
    }
    applyImportedSettings(data.settings);
    return { ok: true, message: 'Data imported.' };
  } catch {
    return { ok: false, message: 'That file is not a valid backup.' };
  }
}
