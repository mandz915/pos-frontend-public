import { Component, Output, EventEmitter, ViewChild, ElementRef, OnInit, OnDestroy, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { Result } from '@zxing/library';

@Component({
  selector: 'app-barcode-scanner',
  standalone: true,
  imports: [],
  template: `
    <div class="scanner-overlay">
      <div class="scanner-card">
        <h2>Scan barcode</h2>
        <p class="hint">Point the camera at a product barcode.</p>
        <video #video autoplay playsinline muted></video>
        <div class="scanner-actions">
          <button class="btn" type="button" (click)="cancel()">Cancel</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .scanner-overlay {
      position: fixed; inset: 0; background: rgba(0, 0, 0, 0.85);
      display: flex; align-items: center; justify-content: center;
      z-index: 2000; color: #111;
    }
    .scanner-card {
      background: #fff; padding: 16px; border-radius: 10px;
      max-width: 480px; width: 92vw; max-height: 90vh; box-sizing: border-box;
    }
    .scanner-card h2 { margin: 0 0 8px 0; font-size: 1.25rem; }
    .hint { margin: 0 0 10px 0; font-size: 0.9rem; color: #555; }
    video { width: 100%; height: auto; background: #000; border-radius: 6px;
            display: block; margin: 0 auto 10px auto; box-shadow: 0 4px 12px rgba(0,0,0,0.3); }
    .scanner-actions { display: flex; gap: 8px; justify-content: center; }
  `]
})
export class BarcodeScannerComponent implements OnInit, OnDestroy {
  @Output() scanned = new EventEmitter<string>();
  @Output() cancelled = new EventEmitter<void>();

  @ViewChild('video') video!: ElementRef<HTMLVideoElement>;

  private readonly platformId = inject(PLATFORM_ID);
  private reader?: BrowserMultiFormatReader;
  private controls?: { stop: () => void };

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    this.reader = new BrowserMultiFormatReader();
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then((stream) => {
      const el = this.video.nativeElement;
      el.srcObject = stream;
      el.play().catch(() => { /* autoplay may be blocked until user gesture */ });

      const callback: (result: Result | undefined, error: unknown, controls: { stop: () => void }) => void = (result, error, c) => {
        this.controls = c;
        if (result) {
          this.scanned.emit(result.getText());
        }
      };
      this.reader!.decodeFromVideoElement(el, callback).catch((err) => {
        console.error('Scanner error', err);
        this.cancelled.emit();
      });
    }).catch((err) => {
      console.error('Camera access denied', err);
      this.cancelled.emit();
    });
  }

  ngOnDestroy(): void {
    this.controls?.stop();
    this.reader = undefined;
    const stream = this.video?.nativeElement.srcObject as MediaStream | undefined;
    stream?.getTracks().forEach((track) => track.stop());
  }

  cancel(): void {
    this.controls?.stop();
    this.cancelled.emit();
  }
}
