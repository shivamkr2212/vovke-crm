import type { MediaAsset } from '@/src/lib/types';

import type { Fix, SendTarget, UploadAnswer } from './send';

/**
 * The upload queue's moving parts, outside React (RULES R18).
 *
 * A plain object rather than hooks because a queue is state that changes
 * from a dozen network callbacks at once, and React's state updaters may
 * be run twice: an upload started inside one would go up twice. Here the
 * list is one array, changed in one place, and every change is handed to
 * the page as a fresh copy to draw.
 */

export type UploadStatus = 'queued' | 'uploading' | 'saving' | 'done' | 'skipped' | 'failed';

export interface UploadItem {
  id: string;
  filename: string;
  folder: string;
  size: number;
  kind: string;
  contentType: string | null;
  status: UploadStatus;
  /** 0–100. */
  progress: number;
  message: string | null;
  /** A thumbnail of the file being sent, for the first few of a batch. */
  preview: string | null;
  /** The image whose picture this replaces. */
  replaceId: string | null;
  /** The image already holding this name, when it was skipped for that. */
  existing: MediaAsset | null;
  /** Set once the library has it. */
  replaced: boolean;
  attempts: number;
  /** How the file is redrawn on its way (wrong shape, or too big); null when it goes as it is. */
  fix: Fix | null;
  /** What the list says once it is up, where something was done to it ("Made square — white edges added"). */
  note: string | null;
}

type Send = (
  file: Blob,
  target: SendTarget,
  handlers: { onProgress?: (share: number) => void; onSent?: () => void },
) => Promise<UploadAnswer>;

const going = (item: UploadItem) => item.status === 'queued' || item.status === 'uploading' || item.status === 'saving';

export class UploadEngine {
  private list: UploadItem[] = [];
  private readonly files = new Map<string, Blob>();
  private queue: string[] = [];
  private running = 0;
  private lastSettle = 0;
  private readonly send: Send;
  private readonly onChange: (items: UploadItem[]) => void;
  private readonly onSettle: () => void;
  private readonly atOnce: number;
  private readonly wait: (ms: number) => Promise<void>;

  // Fields written out rather than as constructor parameters: `node --test`
  // strips types but does not compile, and parameter properties are code.
  constructor(
    send: Send,
    onChange: (items: UploadItem[]) => void,
    onSettle: () => void,
    atOnce = 3,
    wait: (ms: number) => Promise<void> = ms => new Promise(resolve => setTimeout(resolve, ms)),
  ) {
    this.send = send;
    this.onChange = onChange;
    this.onSettle = onSettle;
    this.atOnce = atOnce;
    this.wait = wait;
  }

  get items(): UploadItem[] {
    return this.list;
  }

  get busy(): boolean {
    return this.list.some(going);
  }

  /** Adds a checked batch to the top of the list and starts what can go. */
  add(batch: UploadItem[], files: Map<string, Blob>): void {
    for (const [id, file] of files) this.files.set(id, file);
    this.commit([...batch, ...this.list]);
    this.queue.push(...batch.filter(item => item.status === 'queued').map(item => item.id));
    this.pump();
  }

  /** Sends a skipped file again, over the image that holds its name. */
  replace(id: string): void {
    const item = this.find(id);
    if (!item?.existing || !this.files.has(id)) return;
    this.change(id, { status: 'queued', progress: 0, replaceId: item.existing.id, message: null, attempts: 0 });
    this.queue.push(id);
    this.pump();
  }

  retry(id: string): void {
    if (!this.files.has(id)) return;
    this.change(id, { status: 'queued', progress: 0, message: null, attempts: 0 });
    this.queue.push(id);
    this.pump();
  }

  /** Everything not still going leaves the list. Returns what left, for its thumbnails to be let go. */
  clearFinished(): UploadItem[] {
    const gone = this.list.filter(item => !going(item));
    for (const item of gone) this.files.delete(item.id);
    this.commit(this.list.filter(going));
    return gone;
  }

  /** Whatever has not started yet does not. What is already going finishes. */
  stopWaiting(): void {
    const stopped = new Set(this.queue);
    this.queue = [];
    this.commit(
      this.list.map(item =>
        stopped.has(item.id) ? { ...item, status: 'skipped', progress: 100, message: 'Stopped before it went up.' } : item,
      ),
    );
    if (this.running === 0) this.settle();
  }

  private find(id: string): UploadItem | undefined {
    return this.list.find(item => item.id === id);
  }

  private commit(next: UploadItem[]): void {
    this.list = next;
    this.onChange(next);
  }

  private change(id: string, patch: Partial<UploadItem>): void {
    this.commit(this.list.map(item => (item.id === id ? { ...item, ...patch } : item)));
  }

  private settle(): void {
    this.lastSettle = Date.now();
    this.onSettle();
  }

  private pump(): void {
    while (this.running < this.atOnce && this.queue.length > 0) {
      const id = this.queue.shift()!;
      const item = this.find(id);
      const file = this.files.get(id);
      if (!item || !file || item.status !== 'queued') continue;
      this.running += 1;
      this.change(id, { status: 'uploading', progress: 1, message: null });
      void this.run(item, file);
    }
  }

  private async run(item: UploadItem, file: Blob): Promise<void> {
    let shown = 0;
    const answer = await this.send(
      file,
      {
        kind: item.kind,
        filename: item.filename,
        folder: item.folder,
        contentType: item.contentType ?? file.type,
        replace: item.replaceId,
        fix: item.fix,
      },
      {
        onProgress: share => {
          const percent = Math.min(99, Math.max(1, Math.round(share * 100)));
          if (percent - shown >= 3) {
            shown = percent;
            this.change(item.id, { progress: percent });
          }
        },
        onSent: () => this.change(item.id, { status: 'saving', progress: 99 }),
      },
    );

    let again = false;
    if (answer.ok) {
      this.files.delete(item.id);
      this.change(item.id, {
        status: 'done',
        progress: 100,
        message: item.note,
        existing: null,
        replaced: Boolean(answer.asset.replaced),
      });
    } else if (answer.code === 'MEDIA_NAME_TAKEN') {
      // Somebody took the name between the check and now.
      this.change(item.id, { status: 'skipped', progress: 100, message: answer.error, existing: answer.existing ?? null });
    } else if ((answer.status === 0 || answer.status === 429 || answer.status >= 503) && item.attempts < 2) {
      // A dropped connection or a busy server is worth another go; a refusal is not.
      this.change(item.id, { status: 'queued', progress: 0, attempts: item.attempts + 1, message: 'Trying again…' });
      again = true;
    } else {
      this.change(item.id, { status: 'failed', progress: 100, message: answer.error });
    }

    this.running -= 1;
    if (again) {
      await this.wait(1500 * (item.attempts + 1));
      this.queue.push(item.id);
    }
    if (this.running === 0 && this.queue.length === 0) this.settle();
    else if (answer.ok && Date.now() - this.lastSettle > 8000) this.settle();
    this.pump();
  }
}
