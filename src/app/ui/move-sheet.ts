import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { messages } from '../errors';
import { Availability, Order, Orders, studioDay, studioTime } from '../orders';
import { Sheet } from './sheet';

/** O cliente escolhe outro dia e hora para a sessão marcada (quadro E, "Remarcar"). */
@Component({
  selector: 'app-move-sheet',
  imports: [Sheet],
  template: `
    <app-sheet heading="Remarcar" [text]="'Hoje: ' + current()" (closed)="closed.emit()">
      @if (days(); as days) {
        @if (days.length) {
          <label
            >Novo dia
            <select (change)="pick($event)">
              @for (item of days; track item.date) {
                <option [value]="item.date" [selected]="item.date === date()">{{ day(item.date) }}</option>
              }
            </select>
          </label>
          <div class="chips" role="group" aria-label="Horário">
            @for (start of starts(); track start) {
              <button type="button" [attr.aria-pressed]="chosen() === start" (click)="chosen.set(start)">
                {{ hour(start) }}
              </button>
            }
          </div>
          <p>O sinal vale para o novo horário. Permitido até 48 horas antes.</p>
        } @else {
          <p>Não há outro horário livre. Fale com o estúdio.</p>
        }
      }
      @if (problem()) {
        <p class="mensagem erro" role="alert">{{ problem() }}</p>
      }
      @if (days()?.length) {
        <button type="button" class="cheio" [disabled]="!chosen() || sending()" (click)="save()">Remarcar</button>
      }
      <button type="button" class="secundario cheio" (click)="closed.emit()">Voltar</button>
    </app-sheet>
  `,
})
export class MoveSheet {
  readonly order = input.required<Order>();
  readonly moved = output<Order>();
  readonly closed = output<void>();

  private readonly orders = inject(Orders);

  protected readonly hour = studioTime;
  protected readonly day = studioDay;
  protected readonly days = signal<Availability['days'] | null>(null);
  protected readonly date = signal('');
  protected readonly chosen = signal('');
  protected readonly sending = signal(false);
  protected readonly problem = signal('');
  protected readonly starts = computed(
    () => this.days()?.find((d) => d.date === this.date())?.starts ?? [],
  );
  protected readonly current = computed(() => {
    const start = this.order().booking?.startsAt;
    return start ? `${studioDay(start)}, ${studioTime(start)}.` : '';
  });

  ngOnInit() {
    this.load();
  }

  private load() {
    this.orders.moveSlots(this.order().id, this.order().booking!.id).subscribe({
      next: ({ days }) => {
        this.days.set(days);
        this.date.set(days[0]?.date ?? '');
        this.chosen.set('');
      },
      error: (error: HttpErrorResponse) => this.refused(error),
    });
  }

  protected pick(event: Event) {
    this.date.set((event.target as HTMLSelectElement).value);
    this.chosen.set('');
  }

  protected save() {
    this.sending.set(true);
    this.problem.set('');
    this.orders.move(this.order().id, this.order().booking!.id, this.chosen()).subscribe({
      next: (order) => this.moved.emit(order),
      error: (error: HttpErrorResponse) => {
        this.sending.set(false);
        this.refused(error);
        // Alguém pegou o horário: a lista é lida de novo.
        if (error.status === 409) this.load();
      },
    });
  }

  private refused(error: HttpErrorResponse) {
    this.problem.set(
      error.status === 409
        ? (error.error?.detail ?? error.error?.title ?? 'Esse horário não está mais livre.')
        : messages(error, 'Não foi possível carregar. Tente de novo.').join(' '),
    );
  }
}
