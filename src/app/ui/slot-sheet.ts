import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, output, signal } from '@angular/core';
import { longDate, studioTime, weekDayName } from '../orders';
import { PanelApi } from '../pages/panel/panel-api';
import { Sheet } from './sheet';

/** Escolher um dia e um horário livre: para remarcar ou marcar a próxima sessão. */
@Component({
  selector: 'app-slot-sheet',
  imports: [Sheet],
  template: `
    <app-sheet [heading]="heading()" [text]="text()" (closed)="closed.emit()">
      <label
        >Novo dia
        <input type="date" [value]="date()" (change)="pick($event)" />
      </label>
      @if (date()) {
        <p class="rotulo">{{ dayName() }}: horários livres</p>
        @if (slots(); as slots) {
          <div class="chips" role="group" aria-label="Horários livres">
            @for (slot of slots; track slot) {
              <button
                type="button"
                [attr.aria-pressed]="slot === chosen()"
                (click)="chosen.set(slot)"
              >
                {{ time(slot) }}
              </button>
            } @empty {
              <span class="apagado">Nenhum horário livre nesse dia.</span>
            }
          </div>
        }
      }
      @if (problem()) {
        <p class="mensagem erro" role="alert">{{ problem() }}</p>
      }
      <button type="button" class="cheio" [disabled]="!chosen() || sending()" (click)="send()">
        {{ action() }}
      </button>
      <button type="button" class="secundario cheio" (click)="closed.emit()">Voltar</button>
    </app-sheet>
  `,
  styles: `
    .rotulo {
      margin-bottom: 0.375rem;
      font-weight: 500;
    }
  `,
})
export class SlotSheet {
  readonly heading = input.required<string>();
  readonly text = input('');
  readonly action = input.required<string>();
  readonly minutes = input.required<number>();
  readonly sending = input(false);
  readonly problem = input('');
  readonly picked = output<string>();
  readonly closed = output<void>();

  private readonly api = inject(PanelApi);
  protected readonly time = studioTime;
  protected readonly date = signal('');
  protected readonly slots = signal<string[] | null>(null);
  protected readonly chosen = signal('');

  protected dayName() {
    return `${weekDayName(this.date())}, ${longDate(this.date())}`;
  }

  protected pick(event: Event) {
    const date = (event.target as HTMLInputElement).value;
    this.date.set(date);
    this.chosen.set('');
    this.slots.set(null);
    if (!date) return;
    this.api.slots(date, this.minutes()).subscribe({
      // Uma resposta atrasada não troca os horários do dia escolhido depois.
      next: (slots) => date === this.date() && this.slots.set(slots),
      error: (_: HttpErrorResponse) => this.slots.set([]),
    });
  }

  protected send() {
    this.picked.emit(this.chosen());
  }
}
