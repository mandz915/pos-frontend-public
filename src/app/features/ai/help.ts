import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AiApi } from '../../core/api/ai.api';
import { AiHelpLink, AiHelpResponse } from '../../core/models';

/** Only in-app paths become links; anything else the server sends is shown as plain text. */
export const internalLinks = (links: AiHelpLink[] | null | undefined): AiHelpLink[] =>
  (links ?? []).filter((l) => /^\/(?!\/)[\w\-/]*$/.test(l.path));

@Component({
  selector: 'app-help',
  imports: [FormsModule, RouterLink],
  template: `
    <h1>✨ Help</h1>
    <p class="ai-note">Ask how to do something in the POS. Answers come from the shop's written procedures and only cover what your role can do. If it is not covered, ask your supervisor.</p>

    <form class="row" style="margin-bottom:12px" (submit)="submit($event)">
      <input class="grow" name="q" [(ngModel)]="question" placeholder="e.g. How do I refund an item?" autocomplete="off" />
      <button class="btn primary" type="submit" [disabled]="busy()">{{ busy() ? 'Looking…' : 'Ask' }}</button>
    </form>

    @if (!answer()) {
      <div class="row">
        @for (e of examples; track e) { <button class="btn sm" type="button" (click)="ask(e)">{{ e }}</button> }
      </div>
    }

    @if (answer(); as a) {
      <div class="card">
        <p>{{ a.answer }}</p>
        @if (a.steps.length) {
          <ol>@for (s of a.steps; track $index) { <li>{{ s }}</li> }</ol>
        }
        @if (links().length) {
          <div class="row">
            @for (l of links(); track l.path) { <a class="btn sm" [routerLink]="l.path">{{ l.label }}</a> }
          </div>
        }
      </div>
    }
  `,
})
export class HelpComponent {
  private readonly ai = inject(AiApi);
  private readonly router = inject(Router);
  protected readonly busy = signal(false);
  protected readonly answer = signal<AiHelpResponse | null>(null);
  protected readonly links = signal<AiHelpLink[]>([]);
  protected question = '';
  protected readonly examples = [
    'How do I open a shift?',
    'How do I hold and resume a sale?',
    'How do I refund an item?',
    'How do I close my shift?',
  ];

  protected submit(ev: Event): void {
    ev.preventDefault();
    void this.ask(this.question);
  }

  protected async ask(text: string): Promise<void> {
    const question = text.trim();
    if (!question || this.busy()) return;
    this.question = question;
    this.busy.set(true);
    try {
      const r = await firstValueFrom(this.ai.help({ question, route: this.router.url }));
      this.answer.set({ ...r, steps: r.steps ?? [] });
      this.links.set(internalLinks(r.links));
    } catch {
      /* toast shown by the interceptor */
    } finally {
      this.busy.set(false);
    }
  }
}
