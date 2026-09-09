import { RecordingState } from '../../core/services/recording-state.service';
import { AsyncPipe } from '@angular/common';
import { Component, OnDestroy, input, output, signal, inject } from '@angular/core';
import { MediaService, MediaUrlPipe } from '../../core/services/media.service';
import { Icon } from '../ui/icon';

@Component({
  selector: 'app-file-uploader',
  imports: [Icon],
  template: ` <label
      class="file-uploader"
      [class.busy]="busy()"
      (dragover)="$event.preventDefault()"
      (drop)="drop($event)"
      ><app-icon name="upload" /><span
        ><strong>{{ busy() ? 'Saving file…' : label() }}</strong
        ><small
          >{{ accept().includes('image') ? 'PNG, JPG, WebP' : 'MP3, WAV, M4A, WebM' }} · up to 25
          MB</small
        ></span
      ><input type="file" [accept]="accept()" [disabled]="busy()" (change)="choose($event)"
    /></label>
    @if (error()) {
      <p class="field-error" role="alert">{{ error() }}</p>
    }`,
})
export class FileUploader {
  accept = input('image/png,image/jpeg,image/webp');
  label = input('Click to upload or drag a file here');
  uploaded = output<string>();
  busy = signal(false);
  error = signal('');
  private media = inject(MediaService);
  choose(event: Event) {
    const el = event.target as HTMLInputElement;
    if (el.files?.[0]) void this.save(el.files[0]);
    el.value = '';
  }
  drop(event: DragEvent) {
    event.preventDefault();
    if (event.dataTransfer?.files[0]) void this.save(event.dataTransfer.files[0]);
  }
  async save(file: File) {
    const kind = this.accept().includes('image') ? 'image/' : 'audio/';
    if (
      !file.type.startsWith(kind) ||
      (kind === 'image/' && !['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
    ) {
      this.error.set('Please choose a supported file type.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      this.uploaded.emit(await this.media.save(file));
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
@Component({
  selector: 'app-audio-player',
  imports: [MediaUrlPipe, AsyncPipe, Icon],
  template: `@if (src()) {
      <div class="audio-player">
        <span class="audio-player-icon"><app-icon name="listening" /></span>
        <div>
          <small>{{ label() }}</small
          ><audio controls preload="metadata" [src]="src() | mediaUrl | async">
            Your browser does not support audio playback.
          </audio>
        </div>
      </div>
    } @else {
      <div class="audio-placeholder">
        <app-icon name="listening" /><span>No audio attached to this section yet.</span>
      </div>
    }`,
})
export class AudioPlayer {
  src = input('');
  label = input('Listening recording');
}
@Component({
  selector: 'app-audio-recorder',
  imports: [Icon, FileUploader, AudioPlayer],
  template: ` <div class="recorder" [class.recording]="recording()">
      <span class="record-icon"><app-icon name="speaking" /></span>
      <div>
        <strong>{{ recording() ? 'Recording your response…' : 'Let your voice be heard' }}</strong>
        <p>
          {{
            recording()
              ? seconds() + ' seconds recorded'
              : 'Record your answer or upload an audio file.'
          }}
        </p>
      </div>
      <button
        type="button"
        class="btn"
        [class.btn-danger]="recording()"
        [class.btn-secondary]="!recording()"
        [disabled]="busy()"
        (click)="recording() ? stop() : start()"
      >
        <app-icon [name]="recording() ? 'check' : 'speaking'" />{{
          recording() ? 'Stop recording' : busy() ? 'Saving…' : 'Record answer'
        }}
      </button>
    </div>
    @if (error()) {
      <p class="field-error" role="alert">{{ error() }}</p>
    }
    @if (value()) {
      <app-audio-player [src]="value()" label="Your recording" />
    }
    <app-file-uploader
      accept="audio/*"
      label="Or upload a recording"
      (uploaded)="changed.emit({ audioUrl: $event })"
    />`,
})
export class AudioRecorder implements OnDestroy {
  value = input('');
  changed = output<{ audioUrl: string }>();
  recording = signal(false);
  seconds = signal(0);
  busy = signal(false);
  error = signal('');
  private media = inject(MediaService);
  private recorder?: MediaRecorder;
  private stream?: MediaStream;
  private timer?: ReturnType<typeof setInterval>;
  private alive = true;
  private recordingState = inject(RecordingState);
  private pending = false;
  async start() {
    if (this.recordingState.pending()) {
      this.error.set('Finish saving your other recording first.');
      return;
    }
    this.error.set('');
    this.pending = true;
    this.recordingState.begin();
    this.busy.set(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error('Recording is not supported here. You can upload an audio file instead.');
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!this.alive) {
        this.stream.getTracks().forEach((track) => track.stop());
        return;
      }
      this.recorder = new MediaRecorder(this.stream);
      const chunks: Blob[] = [];
      this.recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      this.recorder.onstop = async () => {
        this.stream?.getTracks().forEach((track) => track.stop());
        if (!this.alive) return;
        this.busy.set(true);
        try {
          this.changed.emit({
            audioUrl: await this.media.save(
              new Blob(chunks, { type: this.recorder?.mimeType || 'audio/webm' }),
            ),
          });
        } catch (error) {
          this.error.set((error as Error).message);
        } finally {
          this.busy.set(false);
          this.finishPending();
        }
      };
      this.recorder.start();
      this.busy.set(false);
      this.recording.set(true);
      this.seconds.set(0);
      this.timer = setInterval(() => {
        this.seconds.update((value) => value + 1);
        if (this.seconds() >= 300) this.stop();
      }, 1000);
    } catch {
      this.busy.set(false);
      this.finishPending();
      this.error.set(
        'Microphone access was unavailable. Allow access in your browser or upload a recording.',
      );
      this.stream?.getTracks().forEach((track) => track.stop());
    }
  }
  private finishPending() {
    if (this.pending) {
      this.pending = false;
      this.recordingState.end();
    }
  }
  stop() {
    clearInterval(this.timer);
    if (this.recorder?.state === 'recording') this.recorder.stop();
    this.recording.set(false);
  }
  ngOnDestroy() {
    this.alive = false;
    this.finishPending();
    this.stop();
    this.stream?.getTracks().forEach((track) => track.stop());
  }
}
