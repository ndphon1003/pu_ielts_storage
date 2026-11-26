import { HttpClient } from '@angular/common/http';
import { Injectable, Pipe, PipeTransform, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { appConfigValues } from '../config/app-config';
import { SessionTokenService } from './session-token.service';

@Injectable({ providedIn: 'root' })
export class MediaService {
  private cache = new Map<string, Promise<string>>();
  private http = inject(HttpClient);
  private token = inject(SessionTokenService);
  private db(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('ielts-practice-media', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('files');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('File storage is unavailable in this browser.'));
    });
  }
  async save(file: Blob): Promise<string> {
    const limitMb = file.type.startsWith('video/') ? 500 : 25;
    if (file.size > limitMb * 1024 * 1024)
      throw new Error(`Please choose a file no larger than ${limitMb} MB.`);
    try {
      const result = await firstValueFrom(this.http.post<{ url: string }>(
        `${appConfigValues.apiBaseUrl}/media`, file,
        { headers: { ...this.token.headers(), 'Content-Type': file.type } },
      ));
      return result.url;
    } catch (error) {
      const value = error as { error?: { error?: string } };
      throw new Error(value.error?.error ?? 'Unable to upload this file.');
    }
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
