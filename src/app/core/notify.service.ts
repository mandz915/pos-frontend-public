import { Injectable, signal } from '@angular/core';
import { ApiFailure } from './api-failure';

export type ToastKind = 'info' | 'success' | 'error';
export interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

export function toApiError(e: unknown): { message: string; details?: string[] } {
  if (e instanceof ApiFailure) return { message: e.message, details: e.details };
  if (e instanceof Error) return { message: e.message };
  return { message: String(e) };
}

@Injectable({ providedIn: 'root' })
export class NotifyService {
  private nextId = 1;
  readonly toasts = signal<Toast[]>([]);

  push(message: string, kind: ToastKind = 'info', ms = 6000): void {
    const id = this.nextId++;
    this.toasts.update((t) => [...t, { id, kind, message }]);
    setTimeout(() => this.dismiss(id), ms);
  }
  error(message: string): void {
    this.push(message, 'error');
  }
  ok(message: string): void {
    this.push(message, 'success', 3500);
  }
  success(message: string): void {
    this.push(message, 'success', 3500);
  }
  dismiss(id: number): void {
    this.toasts.update((t) => t.filter((x) => x.id !== id));
  }
}
