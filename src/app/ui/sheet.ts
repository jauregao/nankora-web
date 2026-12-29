import { Component, ElementRef, afterNextRender, input, output, viewChild } from '@angular/core';

/** Folha de confirmação: sobe de baixo no celular, fica no meio no computador (quadro C, estados). */
@Component({
  selector: 'app-sheet',
  template: `
    <dialog
      #dialog
      aria-labelledby="folha-titulo"
      (cancel)="cancel($event)"
      (click)="outside($event)"
    >
      <div class="corpo">
        <h2 id="folha-titulo">{{ heading() }}</h2>
        @if (text()) {
          <p>{{ text() }}</p>
        }
        <ng-content />
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(28rem, 100%);
      max-width: 100%;
      max-height: 92dvh;
      margin: auto;
      padding: 0;
      border: 0;
      border-top: 3px solid var(--sangue);
      background: var(--superficie);
      color: var(--osso);
    }
    dialog::backdrop {
      background: rgb(11 10 10 / 78%);
    }
    .corpo {
      padding: 1.375rem 1.3125rem;
    }
    h2 {
      margin: 0 0 0.25rem;
      font-size: 1.75rem;
    }
    p {
      margin: 0 0 1.125rem;
      font-size: 0.875rem;
    }
    :host ::ng-deep button.cheio {
      margin-top: 0.75rem;
    }
    :host ::ng-deep .chips {
      margin-bottom: 1.125rem;
    }
    @media (max-width: 48rem) {
      dialog {
        width: 100%;
        margin: auto 0 0;
      }
    }
  `,
})
export class Sheet {
  readonly heading = input.required<string>();
  readonly text = input('');
  readonly closed = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    afterNextRender(() => {
      const dialog = this.dialog().nativeElement;
      // O jsdom dos testes não tem showModal.
      if (dialog.showModal) dialog.showModal();
      else dialog.setAttribute('open', '');
    });
  }

  protected cancel(event: Event) {
    event.preventDefault();
    this.closed.emit();
  }

  protected outside(event: MouseEvent) {
    if (event.target === this.dialog().nativeElement) this.closed.emit();
  }
}
