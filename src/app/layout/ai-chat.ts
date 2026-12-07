import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { CardModule } from 'primeng/card';
import { ScrollPanelModule } from 'primeng/scrollpanel';

interface Msg { role: 'user' | 'ai'; text: string; }

@Component({
  selector: 'app-ai-chat',
  imports: [ButtonModule, InputTextModule, CardModule, ScrollPanelModule, FormsModule],
  styles: [`
    .fab { position: fixed; bottom: 16px; right: 16px; z-index: 1000; }
    .panel { position: fixed; bottom: 72px; right: 16px; width: 360px; max-height: 480px; z-index: 1000; }
    .msgs { height: 320px; overflow: auto; padding: 8px; display: flex; flex-direction: column; gap: 8px; }
    .msg { padding: 8px 12px; border-radius: 8px; max-width: 85%; white-space: pre-wrap; }
    .user { align-self: flex-end; background: var(--p-primary-color); color: #fff; }
    .ai { align-self: flex-start; background: #f1f3f5; }
    .row { display: flex; gap: 8px; padding: 8px; }
  `],
  template: `
    @if (!open()) {
      <p-button class="fab" icon="pi pi-comments" label="AI Help" (onClick)="open.set(true)" />
    } @else {
      <p-card class="panel" header="AI Assistant">
        <div class="msgs">
          @for (m of messages(); track $index) { <div class="msg" [class.user]="m.role==='user'" [class.ai]="m.role==='ai'">{{ m.text }}</div> }
        </div>
        <div class="row">
          <input pInputText [(ngModel)]="draft" (keyup.enter)="send()" placeholder="Ask anything..." style="flex:1" />
          <p-button icon="pi pi-send" (onClick)="send()" [disabled]="busy()" />
        </div>
        <div style="padding:4px 8px"><p-button label="Close" severity="secondary" size="small" (onClick)="open.set(false)" /></div>
      </p-card>
    }
  `,
})
export class AiChat {
  open = signal(false);
  busy = signal(false);
  draft = '';
  messages = signal<Msg[]>([{ role: 'ai', text: 'Hi! I can help with navigation, sales, shifts, and resources.' }]);
  async send() {
    const text = this.draft.trim();
    if (!text) return;
    this.messages.update(m => [...m, { role: 'user', text }]);
    this.draft = '';
    this.busy.set(true);
    await new Promise(r => setTimeout(r, 400));
    this.messages.update(m => [...m, { role: 'ai', text: this.reply(text) }]);
    this.busy.set(false);
  }
  private reply(q: string): string {
    const l = q.toLowerCase();
    if (l.includes('tenant')) return 'Go to /tenants to manage companies.';
    if (l.includes('sale')) return 'Sales are under /sales; filter by date/status.';
    if (l.includes('shift')) return 'Shifts at /shifts; open/close from the Till.';
    if (l.includes('till')) return 'Till is at /till for checkout.';
    return 'Try asking about tenants, sales, shifts, or till.';
  }
}
