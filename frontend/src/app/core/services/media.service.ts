import { Injectable, Pipe, PipeTransform, inject } from '@angular/core';
import { newId } from '../models/practice';

@Injectable({ providedIn: 'root' })
export class MediaService {
  private cache = new Map<string, Promise<string>>();
  private db(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('ielts-practice-media', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('files');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('File storage is unavailable in this browser.'));
    });
  }
  async save(file: Blob): Promise<string> {
    if (file.size > 25 * 1024 * 1024) throw new Error('Please choose a file smaller than 25 MB.');
    const key = `media:${newId()}`;
    const db = await this.db();
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction('files', 'readwrite');
        transaction.objectStore('files').put(file, key);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () =>
          reject(new Error('Unable to save this file. Your browser storage may be full.'));
      });
    } finally {
      db.close();
    }
    return key;
  }
  resolve(key: string): Promise<string> {
    if (!key.startsWith('media:')) return Promise.resolve(key);
    if (!this.cache.has(key)) this.cache.set(key, this.load(key));
    return this.cache.get(key)!;
  }
  private async load(key: string): Promise<string> {
    try {
      const db = await this.db();
      const file = await new Promise<Blob | undefined>((resolve, reject) => {
        const request = db.transaction('files').objectStore('files').get(key);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      db.close();
      return file ? URL.createObjectURL(file) : '';
    } catch {
      return '';
    }
  }
}
@Pipe({ name: 'mediaUrl' })
export class MediaUrlPipe implements PipeTransform {
  private media = inject(MediaService);
  transform(value: string): Promise<string> {
    return this.media.resolve(value);
  }
}
