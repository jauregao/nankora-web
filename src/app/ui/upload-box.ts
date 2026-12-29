import { Component, ElementRef, input, output, signal, viewChild } from '@angular/core';

/** Caixa tracejada para escolher um arquivo, com o nome do escolhido embaixo (quadros G7 e G8). */
@Component({
  selector: 'app-upload-box',
  template: `
    <label>
      <span>{{ heading() }}</span>
      <small>{{ hint() }}</small>
      @if (action()) {
        <u>{{ action() }}</u>
      }
      <input
        #field
        class="so-leitor"
        type="file"
        [accept]="accept()"
        [multiple]="multiple()"
        [attr.aria-label]="label()"
        (change)="pick($event)"
      />
    </label>
    @if (names()) {
      <p>
        {{ names() }} · <button type="button" class="ligacao" (click)="clear()">remover</button>
      </p>
    }
  `,
  styles: `
    :host {
      display: block;
      margin-bottom: 0.875rem;
    }
    label {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.375rem;
      margin: 0;
      padding: 1.25rem;
      border: 2px dashed var(--borda-campo);
      text-align: center;
      cursor: pointer;
    }
    label:focus-within {
      outline: 2px solid var(--osso);
    }
    small {
      color: var(--apagado);
    }
    p {
      margin: 0.75rem 0 0;
      overflow-wrap: anywhere;
    }
  `,
})
export class UploadBox {
  readonly heading = input.required<string>();
  readonly hint = input.required<string>();
  /** O nome do campo para leitores de tela. */
  readonly label = input.required<string>();
  readonly action = input('');
  readonly accept = input('image/jpeg,image/png,application/pdf');
  readonly multiple = input(false);
  readonly picked = output<Event>();
  readonly removed = output<void>();

  protected readonly names = signal('');
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');

  protected pick(event: Event) {
    const files = Array.from((event.target as HTMLInputElement).files ?? []);
    this.names.set(files.map((file) => file.name).join(', '));
    this.picked.emit(event);
  }

  protected clear() {
    this.field().nativeElement.value = '';
    this.names.set('');
    this.removed.emit();
  }
}
