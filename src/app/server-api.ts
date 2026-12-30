import { FetchBackend, HttpRequest } from '@angular/common/http';
import { Injectable, REQUEST_CONTEXT, inject } from '@angular/core';

/**
 * No servidor, `/v1/...` vai direto para a API (`API_URL`), e não para o endereço que o visitante abriu. A
 * troca é no fim da cadeia, então o cache que segue para o navegador guarda o caminho relativo. Nenhum cookie
 * do visitante é repassado: o servidor só lê o que é público. O IP dele vai junto (`X-Forwarded-For`), para o
 * limite de chamadas não juntar todo mundo no IP deste servidor.
 */
@Injectable()
export class ApiBackend extends FetchBackend {
  private readonly context = inject(REQUEST_CONTEXT, { optional: true }) as {
    visitorIp?: string;
  } | null;

  override handle(request: HttpRequest<unknown>) {
    const { pathname, search } = new URL(request.url, 'http://servidor');
    const api = process.env['API_URL'] || 'http://localhost:5253';
    const ip = this.context?.visitorIp;
    return super.handle(
      request.clone({
        url: new URL(pathname + search, api).href,
        setHeaders: ip ? { 'X-Forwarded-For': ip } : {},
      }),
    );
  }
}
