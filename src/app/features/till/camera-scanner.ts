import { AfterViewInit, Component, ElementRef, OnDestroy, output, signal, viewChild } from '@angular/core';

interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedBarcode[]>;
}
type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf'];

/**
 * Reads barcodes with the device camera (Chrome on Android) and emits each code.
 * The camera needs a secure context (https:// or an origin Chrome is told to trust).
 */
@Component({
  selector: 'app-camera-scanner',
  template: `
    <div class="card">
      @if (error()) {
        <p>{{ error() }}</p>
      } @else {
        <video #video playsinline muted autoplay style="width: 100%; max-height: 45vh; background: #000; border-radius: 8px"></video>
        <p class="muted">Point the camera at a barcode. Each scan is added to the cart.</p>
      }
      <button class="btn" type="button" (click)="closed.emit()">Close camera</button>
    </div>
  `,
})
export class CameraScannerComponent implements AfterViewInit, OnDestroy {
  readonly scanned = output<string>();
  readonly closed = output<void>();

  protected readonly error = signal('');
  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('video');

  private stream: MediaStream | null = null;
  private timer: number | null = null;
  private destroyed = false;
  private busy = false;
  private last = '';
  private lastAt = 0;

  ngAfterViewInit(): void {
    void this.start();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.stop();
  }

  private async start(): Promise<void> {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      this.error.set('The camera needs a secure page. Open the site with https://, or set the browser to trust this address.');
      return;
    }
    const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
    if (!Detector) {
      this.error.set('This browser cannot read barcodes. Use Chrome on Android, or a scanner that types.');
      return;
    }
    const detector = new Detector({ formats: FORMATS });
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    } catch {
      this.error.set('The camera is blocked. Allow camera access for this site, then open the camera again.');
      return;
    }
    const el = this.video()?.nativeElement;
    if (this.destroyed || !el) {
      this.stop();
      return;
    }
    el.srcObject = this.stream;
    try {
      await el.play();
    } catch {
      /* autoplay is already set; keep going */
    }
    this.timer = window.setInterval(() => void this.tick(detector, el), 250);
  }

  private async tick(detector: BarcodeDetectorLike, el: HTMLVideoElement): Promise<void> {
    if (this.busy || el.readyState < 2) return;
    this.busy = true;
    try {
      const found = await detector.detect(el);
      const code = found[0]?.rawValue?.trim();
      const now = Date.now();
      // the same code is ignored for 1.5 s so one scan is not added twice
      if (code && (code !== this.last || now - this.lastAt > 1500)) {
        this.last = code;
        this.lastAt = now;
        navigator.vibrate?.(60);
        this.scanned.emit(code);
      }
    } catch {
      /* frame not ready */
    } finally {
      this.busy = false;
    }
  }

  private stop(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }
}
