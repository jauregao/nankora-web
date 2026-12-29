import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { messages } from '../../errors';
import { hourLabel, money, monthName, orderTitle, weekDayName } from '../../orders';
import { Session } from '../../session';
import { Loading } from '../../ui/loading';
import { Sheet } from '../../ui/sheet';
import { SlotSheet } from '../../ui/slot-sheet';
import { State } from '../../ui/state';
import { Block, Calendar, PanelApi, Session as Booked } from './panel-api';

type Open = 'reschedule' | 'cancel' | 'no-show' | 'block' | null;

const pad = (value: number) => String(value).padStart(2, '0');
const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};
const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
const waiting = (status: string) => status === 'EmAnalise' || status === 'Recusada';

/** Agenda do mês com as ações de cada sessão (quadro C4). */
@Component({
  selector: 'app-calendar-page',
  imports: [Loading, ReactiveFormsModule, RouterLink, Sheet, SlotSheet, State],
  templateUrl: './calendar-page.html',
  styleUrls: ['./calendar-page.scss', './calendar-page.day.scss'],
})
export class CalendarPage {
  private readonly api = inject(PanelApi);
  private readonly account = inject(Session);

  protected readonly money = money;
  protected readonly hour = hourLabel;
  protected readonly title = orderTitle;
  protected readonly weekDays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

  protected readonly month = signal(today().slice(0, 7));
  protected readonly data = signal<Calendar | null>(null);
  protected readonly failed = signal(false);
  protected readonly day = signal(today());
  private readonly picked = signal('');
  protected readonly sheet = signal<Open>(null);
  protected readonly sending = signal(false);
  protected readonly problem = signal('');

  protected readonly reason = new FormControl('', { nonNullable: true });
  protected readonly block = new FormGroup({
    from: new FormControl('', { nonNullable: true }),
    to: new FormControl('', { nonNullable: true }),
    allDay: new FormControl(true, { nonNullable: true }),
    fromTime: new FormControl('', { nonNullable: true }),
    toTime: new FormControl('', { nonNullable: true }),
    note: new FormControl('', { nonNullable: true }),
  });

  protected readonly heading = computed(() => {
    const month = this.month();
    const name = capital(monthName(`${month}-01`));
    return month.startsWith(today().slice(0, 4)) ? name : `${name} ${month.slice(0, 4)}`;
  });

  protected readonly cells = computed(() => {
    const month = this.month();
    const [year, number] = month.split('-').map(Number);
    const first = new Date(Date.UTC(year, number - 1, 1)).getUTCDay();
    const length = new Date(Date.UTC(year, number, 0)).getUTCDate();
    const cells = Array.from({ length: Math.ceil((first + length) / 7) * 7 }, (_, index) => {
      const day = index - first + 1;
      if (day < 1 || day > length) return null;
      const date = `${month}-${pad(day)}`;
      const events = [
        ...this.sessionsOn(date).map((session) => ({
          text: `${hourLabel(session.startsAt)} ${session.clientName.split(' ')[0]}`,
          kind: waiting(session.status)
            ? 'espera'
            : session.status === 'Confirmada'
              ? 'confirmado'
              : 'passada',
        })),
        ...this.blocksOn(date).map(() => ({ text: 'Bloqueado', kind: 'bloqueado' })),
      ];
      return { date, number: day, events };
    });
    return cells;
  });

  protected readonly sessions = computed(() => this.sessionsOn(this.day()));
  protected readonly blocks = computed(() => this.blocksOn(this.day()));
  protected readonly dayName = computed(
    () => `${weekDayName(this.day())}, ${Number(this.day().slice(8))}`,
  );
  /** A sessão aberta: a escolhida, ou a que espera alguma coisa. */
  protected readonly open = computed(() => {
    const sessions = this.sessions();
    return (
      sessions.find((s) => s.id === this.picked()) ??
      sessions.find((s) => waiting(s.status)) ??
      sessions[0]
    );
  });

  constructor() {
    this.load();
  }

  private sessionsOn(date: string) {
    return this.data()?.sessions.filter((s) => s.startsAt.startsWith(date)) ?? [];
  }

  private blocksOn(date: string) {
    return (
      this.data()?.blocks.filter((block) => {
        const end = block.endsAt.slice(0, 10);
        // Um bloqueio que acaba à meia-noite não pega o dia seguinte.
        const last = block.endsAt.slice(11, 16) === '00:00' ? date < end : date <= end;
        return block.startsAt.slice(0, 10) <= date && last;
      }) ?? []
    );
  }

  protected count(events: { kind: string }[]) {
    const sessions = events.filter((e) => e.kind !== 'bloqueado').length;
    const blocked = events.length > sessions ? ', bloqueado' : '';
    return `${sessions} ${sessions === 1 ? 'sessão' : 'sessões'}${blocked}`;
  }

  protected started(session: Booked) {
    return Date.parse(session.startsAt) <= Date.now();
  }

  protected situation(session: Booked) {
    return {
      Confirmada: 'Confirmado',
      EmAnalise: 'Sinal em conferência',
      Recusada: 'Esperando novo comprovante',
      Concluida: 'Realizada',
      Falta: 'Não veio',
    }[session.status];
  }

  protected until(block: Block) {
    const sameDay = block.startsAt.slice(0, 10) === block.endsAt.slice(0, 10);
    return sameDay ? `${hourLabel(block.startsAt)} até ${hourLabel(block.endsAt)}` : 'o dia todo';
  }

  protected move(step: -1 | 1) {
    const [year, number] = this.month().split('-').map(Number);
    const date = new Date(Date.UTC(year, number - 1 + step, 1));
    const month = date.toISOString().slice(0, 7);
    this.month.set(month);
    this.day.set(today().startsWith(month) ? today() : `${month}-01`);
    this.data.set(null);
    this.load();
  }

  protected choose(date: string) {
    this.day.set(date);
    this.picked.set('');
  }

  protected pick(id: string) {
    this.picked.set(id);
  }

  protected load() {
    this.failed.set(false);
    const month = this.month();
    this.api.calendar(month).subscribe({
      // Trocar de mês depressa não deixa a resposta antiga por cima.
      next: (data) => month === this.month() && this.data.set(data),
      error: (error: HttpErrorResponse) => {
        if (error.status === 401) this.account.expired();
        else if (month === this.month()) this.failed.set(true);
      },
    });
  }

  protected show(sheet: Open) {
    this.sheet.set(sheet);
    this.problem.set('');
    this.reason.reset();
    if (sheet === 'block') this.block.reset({ from: this.day(), to: this.day(), allDay: true });
  }

  protected reschedule(startsAt: string) {
    this.send(this.api.reschedule(this.open()!.id, startsAt));
  }

  protected cancel() {
    const reason = this.reason.value.trim();
    if (!reason) {
      this.problem.set('Escreva o motivo.');
      return;
    }
    this.send(this.api.cancel(this.open()!.id, reason));
  }

  protected finish(how: 'complete' | 'no-show') {
    this.send(this.api.finish(this.open()!.id, how));
  }

  protected save() {
    const { from, to, allDay, fromTime, toTime, note } = this.block.getRawValue();
    if (!from || !to) {
      this.problem.set('Escolha os dois dias.');
      return;
    }
    this.send(this.api.block(from, to, allDay ? '' : fromTime, allDay ? '' : toTime, note));
  }

  protected unblock(id: string) {
    this.send(this.api.unblock(id));
  }

  protected minutes(session: Booked) {
    return Math.round((Date.parse(session.endsAt) - Date.parse(session.startsAt)) / 60_000);
  }

  private send(request: Observable<unknown>) {
    if (this.sending()) return;
    this.sending.set(true);
    this.problem.set('');
    request.subscribe({
      next: () => {
        this.sending.set(false);
        this.sheet.set(null);
        this.load();
        this.account.countPending();
      },
      error: (error: HttpErrorResponse) => {
        this.sending.set(false);
        if (error.status === 401) this.account.expired();
        else
          this.problem.set(
            error.error?.detail ?? messages(error, 'Não deu para enviar. Tente de novo.').join(' '),
          );
      },
    });
  }
}
