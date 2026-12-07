import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AiApi } from '../../core/api/ai.api';
import { AiChatTurn } from '../../core/models';
import { NotifyService } from '../../core/notify.service';

@Component({
  selector: 'app-insights',
  imports: [FormsModule],
  template: `
    <h1>✨ Sales insights</h1>
    <p class="ai-note">Ask about sales in plain language. Answers are AI-generated from your sales reports — check key figures in Reports before acting.</p>

    <div class="row" style="margin-bottom:12px">
      <label>From <input type="date" name="from" [(ngModel)]="from" /></label>
      <label>To <input type="date" name="to" [(ngModel)]="to" /></label>
    </div>

    <div class="chat" aria-live="polite">
      @for (m of turns(); track $index) {
        <div [class]="'bubble ' + m.role">{{ m.content }}</div>
      }
      @if (busy()) { <div class="bubble assistant muted">Thinking…</div> }
    </div>

    @if (!turns().length) {
      <div class="row" style="margin-bottom:12px">
        @for (s of starters; track s) { <button class="btn sm" type="button" (click)="ask(s)">{{ s }}</button> }
      </div>
    }
    @if (followUps().length) {
      <div class="row" style="margin-bottom:12px">
        @for (s of followUps(); track s) { <button class="btn sm" type="button" (click)="ask(s)">{{ s }}</button> }
      </div>
    }

    <form class="row" (submit)="submit($event)">
      <input class="grow" name="q" [(ngModel)]="question" placeholder="e.g. Which products sold best last week?" autocomplete="off" />
      <button class="btn primary" type="submit" [disabled]="busy()">Ask</button>
    </form>
  `,
})
export class InsightsComponent {
  private readonly ai = inject(AiApi);
  private readonly notify = inject(NotifyService);
  protected readonly turns = signal<AiChatTurn[]>([]);
  protected readonly followUps = signal<string[]>([]);
  protected readonly busy = signal(false);
  protected question = '';
  protected from = '';
  protected to = '';
  protected readonly starters = [
    'How did sales trend over the last 7 days?',
    'Which are my top products?',
    'Which cashier had the most refunds?',
  ];

  protected submit(ev: Event): void {
    ev.preventDefault();
    void this.ask(this.question);
  }

  protected async ask(text: string): Promise<void> {
    const question = text.trim();
    if (!question || this.busy()) return;
    if (this.from && this.to) {
      const days = (Date.parse(this.to) - Date.parse(this.from)) / 86_400_000;
      if (days < 0 || days > 31) {
        this.notify.error('Pick a range of at most 31 days, with From before To.');
        return;
      }
    }
    const history = this.turns();
    this.turns.set([...history, { role: 'user', content: question }]);
    this.question = '';
    this.followUps.set([]);
    this.busy.set(true);
    try {
      const r = await firstValueFrom(
        this.ai.ask({ question, from: this.from || null, to: this.to || null, history: history.slice(-10) }),
      );
      this.turns.update((t) => [...t, { role: 'assistant', content: r.answer }]);
      this.followUps.set(r.followUps ?? []);
    } catch {
      this.turns.update((t) => [...t, { role: 'assistant', content: 'Sorry, the AI service could not answer. Please retry.' }]);
    } finally {
      this.busy.set(false);
    }
  }
}
