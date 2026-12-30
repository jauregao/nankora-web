import { HttpErrorResponse } from '@angular/common/http';
import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { bodyPartNames } from '../api';
import { hourLabel, longDate, money, orderTitle, weekDayName } from '../orders';
import { Session } from '../session';
import { Loading } from '../ui/loading';
import { State } from '../ui/state';
import { Charge } from './panel/fee-api';
import { FeePaySheet } from './panel/fee-pay-sheet';
import { basisText, dueText } from './panel/fee-texts';
import { Home, PanelApi } from './panel/panel-api';

/** Início do painel (quadro C1): o que precisa do tatuador, o dia e a semana. */
@Component({
  selector: 'app-panel-page',
  imports: [FeePaySheet, Loading, RouterLink, State],
  templateUrl: './panel-page.html',
  styleUrl: './panel-page.scss',
})
export class PanelPage {
  private readonly api = inject(PanelApi);
  private readonly session = inject(Session);
  private readonly document = inject(DOCUMENT);

  protected readonly money = money;
  protected readonly hour = hourLabel;
  protected readonly title = orderTitle;
  protected readonly parts = bodyPartNames;
  protected readonly home = signal<Home | null>(null);
  protected readonly failed = signal(false);
  protected readonly copied = signal(false);
  /** A cobrança da taxa sendo marcada como paga. */
  protected readonly paying = signal<Charge | null>(null);
  protected readonly basis = basisText;

  protected readonly name = computed(() => this.session.user()?.name.split(' ')[0] ?? '');
  protected readonly date = computed(() => {
    const now = this.home()?.now;
    return now ? `${weekDayName(now)}, ${longDate(now)}` : '';
  });
  /** Nenhum pedido em andamento nem nada na semana: a tela diz o que fazer. */
  protected readonly empty = computed(() => {
    const home = this.home();
    return (
      !!home &&
      !home.proofs.length &&
      !home.orders.length &&
      !home.week.total &&
      !home.openOrders &&
      !home.fee?.due.length
    );
  });

  /** Os que vencem hoje ou amanhã, no máximo três. */
  protected readonly pressing = computed(
    () => this.home()?.orders.filter((o) => this.urgent(o.expiresAt)).slice(0, 3) ?? [],
  );
  protected readonly rest = computed(
    () => this.home()?.orders.filter((o) => !this.pressing().includes(o)) ?? [],
  );
  protected readonly summary = computed(() => {
    const count = this.rest().length;
    const text = `${count} ${count === 1 ? 'pedido novo' : 'pedidos novos'}`;
    return this.pressing().length || this.home()?.proofs.length ? `Mais ${text}` : text;
  });

  constructor() {
    this.load();
  }

  protected load() {
    this.failed.set(false);
    this.api.home().subscribe({
      next: (home) => this.home.set(home),
      error: (error: HttpErrorResponse) => {
        if (error.status === 401) this.session.expired();
        else this.failed.set(true);
      },
    });
  }

  /** "vence sexta" */
  protected feeDue(charge: Charge) {
    return dueText(charge.dueOn, this.home()!.fee!.today);
  }

  protected feePaid() {
    this.paying.set(null);
    this.load();
  }

  protected copy() {
    const { protocol, host } = this.document.location;
    const link = `${protocol}//${this.home()!.slug}.${host}/`;
    navigator.clipboard?.writeText(link).then(
      () => this.copied.set(true),
      () => this.copied.set(false),
    );
  }

  /** "há 5 horas" */
  protected since(instant: string) {
    const minutes = Math.max(0, (Date.parse(this.home()!.now) - Date.parse(instant)) / 60_000);
    if (minutes < 60) return 'há menos de 1 hora';
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `há ${hours} ${hours === 1 ? 'hora' : 'horas'}`;
    const days = Math.floor(hours / 24);
    return `há ${days} ${days === 1 ? 'dia' : 'dias'}`;
  }

  private daysUntil(instant: string) {
    const day = (value: string) => Date.parse(`${value.slice(0, 10)}T00:00:00Z`);
    return Math.round((day(instant) - day(this.home()!.now)) / 86_400_000);
  }

  protected expires(instant: string) {
    const days = this.daysUntil(instant);
    return days <= 0 ? 'vence hoje' : days === 1 ? 'vence amanhã' : `vence em ${days} dias`;
  }

  protected urgent(instant: string) {
    return this.daysUntil(instant) <= 1;
  }

  protected when(instant: string) {
    const days = this.daysUntil(instant);
    const day = days === 0 ? 'hoje' : days === 1 ? 'amanhã' : longDate(instant);
    return `sessão ${day} às ${hourLabel(instant)}`;
  }
}
