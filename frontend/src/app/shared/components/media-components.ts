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
        ><small>{{ hint() }}</small></span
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
    const accepted = this.accept()
      .split(',')
      .map((item) => item.trim());
    const supported = accepted.some((type) =>
      type.endsWith('/*') ? file.type.startsWith(type.slice(0, -1)) : file.type === type,
    );
    if (!supported) {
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
  hint() {
    const accept = this.accept();
    if (accept.includes('video')) return 'MP3, WAV, M4A, MP4, WebM, MOV · video up to 500 MB';
    if (accept.includes('image')) return 'PNG, JPG, WebP · up to 25 MB';
    return 'MP3, WAV, M4A, WebM · up to 25 MB';
  }
}
@Component({
  selector: 'app-audio-player',
  imports: [MediaUrlPipe, AsyncPipe, Icon],
  template: `@if (src()) {
      <div class="audio-player" [class.media-video]="isVideo()">
        <span class="audio-player-icon"><app-icon name="listening" /></span>
        <div>
          <small>{{ label() }}</small>
          @if (isVideo()) {
            <video controls preload="metadata" [src]="src() | mediaUrl | async">
              Your browser does not support video playback.
            </video>
          } @else {
            <audio controls preload="metadata" [src]="src() | mediaUrl | async">
              Your browser does not support audio playback.
            </audio>
          }
        </div>
      </div>
    } @else {
      <div class="audio-placeholder">
        <app-icon name="listening" /><span>No audio or video attached to this section yet.</span>
      </div>
    }`,
})
export class AudioPlayer {
  src = input('');
  label = input('Listening recording');
  isVideo() {
    return /\.(mp4|video\.webm|mov|ogv)(?:[?#]|$)/i.test(this.src());
  }
}
@Component({
  selector: 'app-audio-recorder',
  imports: [Icon, FileUploader, AudioPlayer],
  template: ` @if (preparationSeconds()) {
      <div class="speaking-preparation" aria-live="polite">
        <p>
          {{
            preparing()
              ? 'Preparation: ' + preparationRemaining() + ' seconds remaining'
              : prepared()
                ? 'Preparation complete. You can record your answer.'
                : 'Prepare for ' +
                  preparationSeconds() +
                  ' seconds, then speak for up to ' +
                  limitSeconds() +
                  ' seconds.'
          }}
        </p>
        <button
          type="button"
          class="btn btn-secondary btn-small"
          [disabled]="preparing() || recording() || busy()"
          (click)="prepare()"
        >
          Start preparation
        </button>
      </div>
    }
    <div class="recorder" [class.recording]="recording()">
      <span class="record-icon"><app-icon name="speaking" /></span>
      <div>
        <strong>{{ recording() ? 'Recording your response…' : 'Let your voice be heard' }}</strong>
        <p>
          {{
            recording()
              ? seconds() + ' / ' + limitSeconds() + ' seconds recorded'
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
  preparationSeconds = input(0);
  limitSeconds = input(300);
  preparationRemaining = signal(0);
  preparing = signal(false);
  prepared = signal(false);
  changed = output<{ audioUrl: string }>();
  recording = signal(false);
  seconds = signal(0);
  busy = signal(false);
  error = signal('');
  private media = inject(MediaService);
  private recorder?: MediaRecorder;
  private stream?: MediaStream;
  private timer?: ReturnType<typeof setInterval>;
  private preparationTimer?: ReturnType<typeof setInterval>;
  private alive = true;
  private recordingState = inject(RecordingState);
  private pending = false;
  prepare() {
    clearInterval(this.preparationTimer);
    this.preparationRemaining.set(this.preparationSeconds());
    this.preparing.set(true);
    this.prepared.set(false);
    this.preparationTimer = setInterval(() => {
      this.preparationRemaining.update((value) => Math.max(0, value - 1));
      if (!this.preparationRemaining()) {
        clearInterval(this.preparationTimer);
        this.preparing.set(false);
        this.prepared.set(true);
      }
    }, 1000);
  }
  async start() {
    if (this.recordingState.pending()) {
      this.error.set('Finish saving your other recording first.');
      return;
    }
    this.error.set('');
    clearInterval(this.preparationTimer);
    this.preparing.set(false);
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
        if (this.seconds() >= this.limitSeconds()) this.stop();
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
    clearInterval(this.preparationTimer);
    this.finishPending();
    this.stop();
    this.stream?.getTracks().forEach((track) => track.stop());
  }
}
