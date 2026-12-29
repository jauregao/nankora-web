import { Component, ElementRef, computed, inject, input, linkedSignal, model } from '@angular/core';
import { hoursText, studioTime } from '../orders';

/** Um dia com horário livre. Os horários vêm com o fuso do estúdio. */
export interface FreeDay {
  date: string; // aaaa-mm-dd
  starts: string[]; // ISO 8601
}

const months = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];
const weekDays = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

/** Em UTC, para o fuso do aparelho não trocar o dia. */
const toDate = (date: string) => new Date(`${date}T00:00:00Z`);

const longName = (date: string) => {
  const day = toDate(date);
  return `${weekDays[day.getUTCDay()]}, ${day.getUTCDate()} de ${months[day.getUTCMonth()].toLowerCase()}`;
};

/** Calendário do mês: os dias livres são botões; ao escolher um, aparecem os horários. */
@Component({
  selector: 'app-month-calendar',
  template: `
    @if (month(); as month) {
      <div class="mes">
        <button type="button" class="troca" [disabled]="!previous()" (click)="show(previous())">
          ‹ {{ nameOf(previous() ?? shift(month, -1)) }}
          <span class="leitor">mês anterior</span>
        </button>
        <strong aria-live="polite">{{ nameOf(month) }} de {{ month.slice(0, 4) }}</strong>
        <button type="button" class="troca" [disabled]="!next()" (click)="show(next())">
          {{ nameOf(next() ?? shift(month, 1)) }} ›
          <span class="leitor">próximo mês</span>
        </button>
      </div>

      @if (full()) {
        <div class="cheio-mes">
          <h2>{{ nameOf(month) }} está cheio</h2>
          <p>Não há {{ minutes() ? freeTime(minutes()!) : 'horário livre' }} neste mês.</p>
          @if (next(); as next) {
            <button type="button" class="ver" (click)="show(next)">
              Ver {{ nameOf(next).toLowerCase() }}
            </button>
          }
          <p class="nota">A agenda vai até 90 dias. Sem nada até lá, fale com o estúdio.</p>
        </div>
      }
      <div class="grade" [hidden]="full()" (keydown)="move($event)">
        @for (name of weekHeader; track name) {
          <small aria-hidden="true">{{ name }}</small>
        }
        @for (cell of cells(); track $index) {
          @if (cell?.free) {
            <button
              type="button"
              class="livre"
              [attr.data-date]="cell!.date"
              [attr.aria-label]="cell!.label"
              [attr.aria-pressed]="cell!.date === day()"
              [tabIndex]="cell!.date === tabbable() ? 0 : -1"
              (click)="choose(cell!.date)"
            >
              {{ cell!.number }}
            </button>
          } @else {
            <span aria-hidden="true">{{ cell?.number }}</span>
          }
        }
      </div>
    }

    @if (times(); as times) {
      <h2 id="horarios">{{ times.title }}</h2>
      <div class="horarios" role="group" aria-labelledby="horarios">
        @for (time of times.starts; track time.value) {
          <button
            type="button"
            [attr.aria-pressed]="time.value === selected()"
            (click)="selected.set(time.value)"
          >
            {{ time.label }}
          </button>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    button {
      min-height: 0;
      padding: 0;
      background: transparent;
      border: 0;
      color: var(--osso);
      font-weight: 400;
    }
    .mes {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 0.625rem;
      font-size: 1.125rem;
    }
    .troca {
      min-width: 6rem;
      min-height: 2.75rem;
      text-decoration: underline;
      justify-content: flex-start;
    }
    .troca:last-child {
      justify-content: flex-end;
    }
    .troca:disabled {
      text-decoration: none;
    }
    .leitor {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .grade[hidden] {
      display: none;
    }
    .cheio-mes {
      text-align: center;
      padding: 1.5rem 0;
    }
    .cheio-mes h2 {
      margin-top: 0;
    }
    .cheio-mes .ver {
      min-height: 2.75rem;
      padding: 0 1.25rem;
      border: 1px solid var(--borda-campo);
    }
    .cheio-mes .nota {
      color: var(--apagado);
      font-size: 0.8125rem;
    }
    .grade {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 0.25rem;
      text-align: center;
    }
    small {
      color: var(--apagado);
      padding-bottom: 0.25rem;
    }
    .grade span,
    .grade button {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 3rem;
    }
    @media (min-width: 48rem) {
      .grade span,
      .grade button {
        height: 4rem;
      }
    }
    .grade span {
      color: var(--dia-cheio, #807888);
    }
    .grade .livre {
      background: var(--osso);
      color: var(--preto);
      font-weight: 700;
    }
    .grade .livre[aria-pressed='true'] {
      background: var(--sangue);
      outline: 2px solid var(--osso);
      outline-offset: 2px;
    }
    .grade .livre:focus-visible {
      outline: 3px solid var(--aviso);
      outline-offset: 2px;
    }
    h2 {
      margin: 1.75rem 0 0.625rem;
    }
    .horarios {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .horarios button {
      min-height: 2.75rem;
      padding: 0 1rem;
      border: 1px solid var(--borda-campo);
    }
    .horarios button[aria-pressed='true'] {
      background: var(--osso);
      border-color: var(--osso);
      color: var(--preto);
      font-weight: 700;
    }
  `,
})
export class MonthCalendar {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly days = input.required<FreeDay[]>();
  /** A duração da sessão, para o aviso de mês cheio. */
  readonly minutes = input<number>();
  /** O horário escolhido, como veio em `days`. */
  readonly selected = model<string | null>(null);

  protected readonly weekHeader = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

  private readonly dates = computed(() => this.days().map((d) => d.date));
  private readonly monthsWithDays = computed(() => [
    ...new Set(this.dates().map((d) => d.slice(0, 7))),
  ]);

  /** O dia aberto. Continua aberto se só o horário saiu; some se o dia não tiver mais vaga. */
  protected readonly day = linkedSignal<{ chosen: string | null; dates: string[] }, string | null>({
    source: () => ({ chosen: this.selected()?.slice(0, 10) ?? null, dates: this.dates() }),
    computation: ({ chosen, dates }, previous) => {
      const day = chosen ?? previous?.value ?? null;
      return day && dates.includes(day) ? day : null;
    },
  });
  protected readonly month = linkedSignal<string | null>(
    () => this.day()?.slice(0, 7) ?? this.monthsWithDays()[0] ?? null,
  );
  protected readonly freeTime = (minutes: number) =>
    `${hoursText(minutes)} ${minutes === 60 ? 'livre' : 'livres'}`;
  protected readonly full = computed(
    () => !this.dates().some((d) => d.startsWith(this.month() ?? '')),
  );
  protected readonly previous = computed(() => this.neighbour(-1));
  protected readonly next = computed(() => this.neighbour(1));

  protected readonly cells = computed(() => {
    const month = this.month();
    if (!month) return [];
    const first = toDate(`${month}-01`);
    const length = new Date(
      Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
    ).getUTCDate();
    const free = new Set(this.dates());
    const blanks = Array<null>(first.getUTCDay()).fill(null);
    return [
      ...blanks,
      ...Array.from({ length }, (_, i) => {
        const date = `${month}-${String(i + 1).padStart(2, '0')}`;
        return { date, number: i + 1, free: free.has(date), label: longName(date) };
      }),
    ];
  });

  /** Um único dia entra na ordem do Tab; as setas andam entre os outros. */
  protected readonly tabbable = computed(() => {
    const month = this.month();
    const day = this.day();
    return day && day.startsWith(month!)
      ? day
      : this.dates().find((d) => d.startsWith(month ?? ''));
  });

  protected readonly times = computed(() => {
    const day = this.days().find((d) => d.date === this.day());
    return day
      ? {
          title: longName(day.date),
          starts: day.starts.map((value) => ({ value, label: studioTime(value) })),
        }
      : null;
  });

  protected nameOf(month: string) {
    return months[Number(month.slice(5, 7)) - 1];
  }

  /** O mês ao lado, mesmo sem vaga: aparece apagado. */
  protected shift(month: string, step: number) {
    const date = toDate(`${month}-01`);
    date.setUTCMonth(date.getUTCMonth() + step);
    return date.toISOString().slice(0, 7);
  }

  protected show(month: string | null) {
    if (month) this.month.set(month);
  }

  protected choose(date: string) {
    if (date !== this.day()) this.selected.set(null);
    this.day.set(date);
  }

  protected move(event: KeyboardEvent) {
    const from = (event.target as HTMLElement).dataset['date'];
    if (!from) return;
    const dates = this.dates();
    const inMonth = dates.filter((d) => d.startsWith(from.slice(0, 7)));
    const at = dates.indexOf(from);
    const shifted = (days: number) =>
      new Date(toDate(from).getTime() + days * 86_400_000).toISOString().slice(0, 10);

    const to = {
      ArrowLeft: () => dates[at - 1],
      ArrowRight: () => dates[at + 1],
      ArrowUp: () => dates.filter((d) => d <= shifted(-7)).at(-1),
      ArrowDown: () => dates.find((d) => d >= shifted(7)),
      Home: () => inMonth[0],
      End: () => inMonth.at(-1),
    }[event.key];
    if (!to) return;

    event.preventDefault();
    const date = to();
    if (!date) return;
    this.month.set(date.slice(0, 7));
    // O botão do outro mês só existe depois de o Angular redesenhar.
    setTimeout(() =>
      this.element.nativeElement.querySelector<HTMLElement>(`[data-date="${date}"]`)?.focus(),
    );
  }

  /** Do mês de hoje ao último com vaga; os do meio aparecem mesmo cheios. */
  private neighbour(step: -1 | 1) {
    const all = this.monthsWithDays();
    const month = this.month();
    if (!month) return null;
    const today = new Date().toISOString().slice(0, 7);
    const first = today < all[0] ? today : all[0];
    const to = this.shift(month, step);
    return to >= first && to <= all.at(-1)! ? to : null;
  }
}
