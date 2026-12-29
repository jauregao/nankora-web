import { TestBed } from '@angular/core/testing';
import { MonthCalendar } from './month-calendar';

const at = (date: string, time: string) => `${date}T${time}:00-03:00`;
const days = ['2027-01-12', '2027-01-13', '2027-01-20', '2027-02-02'].map((date) => ({
  date,
  starts: [at(date, '14:00'), at(date, '14:30')],
}));

function render() {
  const fixture = TestBed.createComponent(MonthCalendar);
  fixture.componentRef.setInput('days', days);
  fixture.detectChanges();
  const host: HTMLElement = fixture.nativeElement;
  return {
    fixture,
    host,
    day: (date: string) => host.querySelector<HTMLButtonElement>(`[data-date="${date}"]`)!,
    times: () => [...host.querySelectorAll<HTMLButtonElement>('.horarios button')],
    text: () => host.textContent!,
  };
}

describe('MonthCalendar', () => {
  it('abre no primeiro mês com vaga e só os dias livres são botões', () => {
    const page = render();

    expect(page.text()).toContain('Janeiro de 2027');
    expect(page.host.querySelectorAll('.grade button')).toHaveLength(3);
    expect(page.day('2027-01-12').getAttribute('aria-label')).toBe('Terça, 12 de janeiro');
    expect(page.times()).toHaveLength(0);
  });

  it('mostra os horários do dia clicado e devolve o escolhido', () => {
    const page = render();

    page.day('2027-01-12').click();
    page.fixture.detectChanges();
    page.times()[1].click();
    page.fixture.detectChanges();

    expect(page.times().map((b) => b.textContent!.trim())).toEqual(['14:00', '14:30']);
    expect(page.fixture.componentInstance.selected()).toBe(at('2027-01-12', '14:30'));
    expect(page.times()[1].getAttribute('aria-pressed')).toBe('true');
  });

  it('trocar de dia limpa o horário escolhido', () => {
    const page = render();
    page.fixture.componentRef.setInput('selected', at('2027-01-12', '14:00'));
    page.fixture.detectChanges();

    page.day('2027-01-13').click();

    expect(page.fixture.componentInstance.selected()).toBeNull();
  });

  it('troca de mês', () => {
    const page = render();

    page.host.querySelector<HTMLButtonElement>('.troca:last-child')!.click();
    page.fixture.detectChanges();

    expect(page.text()).toContain('Fevereiro de 2027');
    expect(page.day('2027-02-02').tabIndex).toBe(0);
  });

  it('as setas andam entre os dias livres, também de um mês para o outro', async () => {
    const page = render();
    document.body.append(page.host);
    const press = async (date: string, key: string) => {
      page.day(date).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      page.fixture.detectChanges();
      await new Promise((resolve) => setTimeout(resolve));
      return (document.activeElement as HTMLElement).dataset['date'];
    };

    expect(page.day('2027-01-12').tabIndex).toBe(0);
    expect(page.day('2027-01-13').tabIndex).toBe(-1);
    expect(await press('2027-01-12', 'ArrowRight')).toBe('2027-01-13');
    expect(await press('2027-01-13', 'ArrowDown')).toBe('2027-01-20');
    expect(await press('2027-01-20', 'ArrowRight')).toBe('2027-02-02');
    page.host.remove();
  });
});
