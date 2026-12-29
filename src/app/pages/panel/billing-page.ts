import { Component, computed, inject, signal } from '@angular/core';
import { money, monthName, shortDate } from '../../orders';
import { Loading } from '../../ui/loading';
import { State } from '../../ui/state';
import { BillingTabs } from './billing-tabs';
import { Billing, PanelApi } from './panel-api';

export type Period = 'mes' | 'trimestre' | 'ano' | 'datas';

const groups: Record<string, { name: string; color: string }> = {
  aguardando: { name: 'Aguardando sinal', color: '#c98500' },
  confirmado: { name: 'Confirmado', color: '#2f9e77' },
  realizado: { name: 'Realizado', color: 'var(--sangue)' },
};

const iso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const fullDate = (date: string) => `${shortDate(date)}/${date.slice(0, 4)}`;

/** As datas de cada período pronto, contando o mês atual. */
export function range(period: Exclude<Period, 'datas'>, today: Date): [string, string] {
  const year = today.getFullYear();
  const month = today.getMonth();
  if (period === 'ano') return [`${year}-01-01`, `${year}-12-31`];
  return [
    iso(new Date(year, month - (period === 'mes' ? 0 : 2), 1)),
    iso(new Date(year, month + 1, 0)),
  ];
}

/** As fatias do gráfico num círculo de raio 1, começando no alto. */
export function slices(values: number[]) {
  const total = values.reduce((sum, value) => sum + value, 0);
  let start = 0;
  return values.map((value) => {
    const share = total ? value / total : 0;
    const point = (at: number, radius = 1) =>
      [Math.sin(at * 2 * Math.PI) * radius, -Math.cos(at * 2 * Math.PI) * radius].map(
        (n) => +n.toFixed(4),
      );
    const from = point(start);
    const to = point(start + share);
    const [x, y] = point(start + share / 2, 0.62);
    start += share;
    return {
      share,
      // Um arco de volta inteira não se desenha: vira duas metades.
      path:
        share >= 1
          ? 'M 0 -1 A 1 1 0 1 1 0 1 A 1 1 0 1 1 0 -1 Z'
          : `M 0 0 L ${from} A 1 1 0 ${share > 0.5 ? 1 : 0} 1 ${to} Z`,
      x,
      y,
    };
  });
}

/** Faturamento (quadro D1): quanto há em cada situação e quanto veio de cada cliente. */
@Component({
  selector: 'app-billing-page',
  imports: [BillingTabs, Loading, State],
  templateUrl: './billing-page.html',
  styleUrl: './billing-page.scss',
})
export class BillingPage {
  private readonly api = inject(PanelApi);

  protected readonly money = money;
  protected readonly periods: [Period, string][] = [
    ['mes', 'Este mês'],
    ['trimestre', '3 meses'],
    ['ano', 'Este ano'],
    ['datas', 'Escolher datas'],
  ];
  protected readonly period = signal<Period>('mes');
  protected readonly data = signal<Billing | null>(null);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly search = signal('');
  protected readonly invalid = signal(false);
  private dates = range('mes', new Date());
  private asked = 0;

  protected readonly title = computed(() => {
    const data = this.data();
    if (!data) return '';
    if (this.period() === 'mes')
      return `${monthName(data.from).replace(/^./, (c) => c.toUpperCase())} de ${data.from.slice(0, 4)}`;
    if (this.period() === 'ano') return data.from.slice(0, 4);
    return `${fullDate(data.from)} a ${fullDate(data.to)}`;
  });
  protected readonly rows = computed(() => {
    const data = this.data()?.groups ?? [];
    const drawn = slices(data.map((group) => group.value));
    return data.map((group, i) => ({ ...group, ...groups[group.status], ...drawn[i] }));
  });
  protected readonly empty = computed(() => !this.data()?.clients.length);
  protected readonly clients = computed(() => {
    const plain = (text: string) =>
      text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
    const wanted = plain(this.search().trim());
    return (this.data()?.clients ?? []).filter((client) => plain(client.name).includes(wanted));
  });

  constructor() {
    this.load();
  }

  protected choose(period: Period) {
    this.period.set(period);
    this.invalid.set(false);
    if (period === 'datas') return;
    this.dates = range(period, new Date());
    this.load();
  }

  protected between(from: string, to: string) {
    this.invalid.set(!from || !to || to < from);
    if (this.invalid()) return;
    this.dates = [from, to];
    this.load();
  }

  protected load() {
    const asked = ++this.asked;
    this.loading.set(true);
    this.failed.set(false);
    this.api.billing(...this.dates).subscribe({
      next: (data) => {
        // Trocar de período depressa não deixa a resposta antiga por cima.
        if (asked !== this.asked) return;
        this.data.set(data);
        this.loading.set(false);
      },
      error: () => {
        if (asked !== this.asked) return;
        this.loading.set(false);
        this.failed.set(true);
      },
    });
  }

  protected day(date: string) {
    return date === iso(new Date()) ? 'hoje' : shortDate(date);
  }

  protected percent(share: number) {
    return `${Math.round(share * 100)}%`;
  }
}
