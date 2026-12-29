import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Loading } from '../ui/loading';
import { Sheet } from '../ui/sheet';
import { State } from '../ui/state';
import { AdminApi, StudioDetail, actionNames, statusNames, stepUpRequired } from './admin-api';
import { Failed } from './failed';
import { loader } from './load';

type Action = 'suspend' | 'unsuspend';
type Step = 'form' | 'sending' | 'step-up' | 'changed' | 'failed' | 'done';

/** Detalhe do tatuador (quadro F4) e confirmações das ações (quadro F5). */
@Component({
  selector: 'app-studio-page',
  imports: [DatePipe, Failed, Loading, RouterLink, Sheet, State],
  templateUrl: './studio-page.html',
  styleUrl: './studio-page.scss',
})
export class StudioPage {
  readonly id = input.required<string>();
  /** Volta do segundo fator: reabre a confirmação. */
  readonly acao = input<string>();

  private readonly api = inject(AdminApi);
  protected readonly view = loader<StudioDetail>();

  protected readonly names = statusNames;
  protected readonly actions = actionNames;
  protected readonly host = location.host;
  protected readonly action = signal<Action | null>(null);
  protected readonly step = signal<Step>('form');
  protected readonly reason = signal('');
  protected readonly confirm = signal('');
  protected readonly missingReason = signal(false);
  protected readonly wrongConfirm = signal(false);
  protected readonly reauthUrl = computed(
    () =>
      `/bff/admin/login?again=true&returnUrl=${encodeURIComponent(`/admin/tatuadores/${this.id()}?acao=${this.action()}`)}`,
  );

  private reopened = false;

  constructor() {
    effect(() => {
      this.id();
      this.load();
    });
    effect(() => {
      const data = this.view.data();
      const action = this.acao();
      if (!data || this.reopened || (action !== 'suspend' && action !== 'unsuspend')) return;
      this.reopened = true;
      if ((action === 'suspend') !== (data.status === 'suspended')) this.open(action);
    });
  }

  protected load() {
    this.view.load(this.api.studio(this.id()));
  }

  protected open(action: Action) {
    this.action.set(action);
    this.step.set('form');
    this.reason.set('');
    this.confirm.set('');
    this.missingReason.set(false);
    this.wrongConfirm.set(false);
  }

  protected close() {
    if (this.step() === 'sending') return;
    this.action.set(null);
  }

  protected refresh() {
    this.action.set(null);
    this.load();
  }

  protected send(event?: Event) {
    event?.preventDefault();
    const studio = this.view.data()!;
    const action = this.action();
    const reason = this.reason().trim();
    this.missingReason.set(!reason);
    this.wrongConfirm.set(
      action === 'suspend' && this.confirm().trim().toLowerCase() !== studio.slug,
    );
    if (this.missingReason() || this.wrongConfirm() || this.step() === 'sending') return;

    this.step.set('sending');
    const request =
      action === 'suspend'
        ? this.api.suspend(studio.id, reason, this.confirm().trim())
        : this.api.unsuspend(studio.id, reason);
    request.subscribe({
      next: () => {
        this.step.set('done');
        this.load();
      },
      error: (error: HttpErrorResponse) => {
        if (error.error?.type === stepUpRequired) this.step.set('step-up');
        else if (!this.api.expired(error))
          this.step.set(error.status === 409 ? 'changed' : 'failed');
      },
    });
  }
}
