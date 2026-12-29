import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Home do produto, como no desenho aprovado. O preço é de demonstração: nada é cobrado. */
@Component({
  selector: 'app-home-page',
  imports: [RouterLink],
  templateUrl: './home-page.html',
  styleUrls: ['./home-page.scss', './home-page.chat.scss', './home-page.mobile.scss'],
})
export class HomePage {
  protected readonly register = '/bff/register?returnUrl=/painel';

  // Título, texto no computador e texto no celular.
  protected readonly steps = [
    [
      'O pedido chega completo',
      'Ideia, referências, local do corpo e tamanho, de uma vez.',
      'Ideia, referências, local do corpo e tamanho.',
    ],
    [
      'Você decide o preço',
      'A calculadora sugere. Nada vai ao cliente sem você aprovar.',
      'Nada vai ao cliente sem você aprovar.',
    ],
    [
      'O cliente escolhe o horário',
      'Só aparecem os horários livres. Sem dois clientes na mesma cadeira.',
      'Só aparecem os horários livres.',
    ],
    [
      'O sinal vai direto pra você',
      'Pix na sua chave. Você confere o comprovante e confirma.',
      'Pix na sua chave. Você confere e confirma.',
    ],
  ];

  protected readonly menu = signal(false);

  protected scrollTo(section: HTMLElement) {
    this.menu.set(false);
    section.scrollIntoView({ behavior: 'smooth' });
  }
}
