import { Injectable, signal } from '@angular/core';

const KEY = 'pos.terminal';

/** Remembers which till this browser is (a device-level setting, so localStorage). */
@Injectable({ providedIn: 'root' })
export class TerminalService {
  readonly terminalId = signal<number | null>(this.read());

  set(id: number | null): void {
    this.terminalId.set(id);
    try {
      if (id == null) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, String(id));
    } catch {
      /* storage unavailable: keep in memory only */
    }
  }

  private read(): number | null {
    try {
      const v = localStorage.getItem(KEY);
      return v ? Number(v) : null;
    } catch {
      return null;
    }
  }
}
