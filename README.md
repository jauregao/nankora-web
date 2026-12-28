# nankora-web

Front-end da Nankora. O back-end fica no repositório [nankora-api](https://github.com/jauregao/nankora-api).

> **Estado atual:** página do tatuador com orçamento e reserva (`ana.localhost`), login pelo gateway e lista de reservas do tatuador (`/painel`), paginada de 20 em 20, já com a identidade visual. O cliente envia o comprovante pelo link do e-mail (`/comprovante`); o tatuador aprova ou recusa no painel e configura preços em `/painel/precos`. A home apresenta o produto, com preço de demonstração, termos e privacidade; o tatuador se cadastra, confirma o e-mail e recupera a senha nas telas do Keycloak, e o estúdio é criado no primeiro acesso ao painel. Antes de o painel abrir, o tatuador passa pelo formulário de liberação em 7 etapas, que salva sozinho e só publica a página no envio (`src/app/pages/onboarding/`). Na página do tatuador o cliente também conversa com o assistente de IA, que responde dúvidas e monta um resumo da ideia. No painel (`/painel/assistente`) o tatuador testa o próprio assistente e lê as conversas dos últimos 30 dias. Com as chaves do Turnstile na API, o chat mostra o CAPTCHA. A conta de cliente ainda é uma tela de espera.

## Objetivo

Interface da plataforma de orçamento e agenda para tatuadores, com duas áreas:

- **Página pública:** o cliente tira dúvidas no chat, calcula o orçamento, reserva um horário e envia o comprovante do sinal, sem criar conta.
- **Painel:** o tatuador faz login, define preços e agenda e valida os comprovantes.

## Endereços

O nome na frente do domínio decide o site (`src/app/tenant.ts`).

| Endereço           | Telas                                                                                              |
| ------------------ | -------------------------------------------------------------------------------------------------- |
| `localhost`        | `/` home, `/termos`, `/privacidade`, `/login` e `/register` do tatuador, `/painel`, `/comprovante` |
| `<slug>.localhost` | `/` página do tatuador, `/login` e `/register` do cliente, `/comprovante`                          |

Um link antigo como `localhost/ana` leva a `ana.localhost`. Em produção vale o mesmo com `nankora.app`.

## Base visual

Cores, campos, botões, cartões e mensagens ficam em `src/styles.scss`; vazio, erro e carregando em `src/app/ui/`; os layouts público, logado e com menu lateral em `src/app/layouts/`.

## Tecnologias

| Área               | Tecnologia                                                                                |
| ------------------ | ----------------------------------------------------------------------------------------- |
| Framework          | Angular 22, standalone components, Router                                                 |
| Linguagem e estilo | TypeScript 6, SCSS; fontes Pirata One e Archivo servidas pelo próprio app (`@fontsource`) |
| Testes             | Vitest com jsdom                                                                          |
| Formatação         | Prettier                                                                                  |

## Como executar

Requer Node.js 24 e npm 11.

```powershell
npm install
```

```powershell
npm start
```

A aplicação abre em `http://localhost:4200`.

Antes, suba a infraestrutura e os quatro serviços do [nankora-api](https://github.com/jauregao/nankora-api). Em desenvolvimento, `proxy.conf.json` encaminha `/v1`, `/bff` e o retorno do login ao gateway em `http://localhost:5253`, então o navegador vê uma origem só. O usuário de teste é `ana` ou `bruno`, com a senha `DEV_USER_PASSWORD` do `.env` da API.

Testes:

```powershell
npm test
```

Os testes de ponta a ponta das telas (Playwright) ficam no `nankora-api`, em `e2e/tests/6-telas*.spec.ts`, porque precisam do ambiente inteiro. O CI de lá baixa este repositório no branch de mesmo nome.

Build de produção, gerado em `dist/`:

```powershell
npm run build
```

## Arquitetura

```mermaid
flowchart TB
    cliente([Cliente]) --> publica[Página pública]
    tatuador([Tatuador]) --> painel[Painel]
    subgraph web[nankora-web / Angular]
        publica
        painel
    end
    publica --> gateway[Gateway YARP / BFF]
    painel --> gateway
    gateway --> keycloak[Keycloak]
    gateway --> servicos[Serviços do nankora-api]
```

## Principais decisões

| Decisão                                                 | Motivo                                                    |
| ------------------------------------------------------- | --------------------------------------------------------- |
| Caminhos relativos e proxy no desenvolvimento, sem CORS | Cookie de sessão na mesma origem                          |
| O navegador fala só com o Gateway                       | Um ponto de entrada para autenticação e limites de acesso |
| Login com Keycloak pelo BFF, sessão em cookie           | Tokens não ficam expostos ao JavaScript                   |
| Cliente sem conta, com link mágico                      | Menos atrito para reservar                                |
| Sem renderização no servidor por enquanto               | Projeto criado sem SSR, mais simples de hospedar          |
| Entrar, cadastrar e recuperar senha nas telas do Keycloak | O app não recebe senha |
| Conversa guardada só no navegador; resposta em partes com `fetch` | Sem dado do visitante no servidor, e o `HttpClient` não entrega SSE de um `POST` |
| Sem tela de pagamento                                   | O cliente só envia o comprovante                          |
| Paleta Sangue e osso, fundo escuro                      | Identidade da marca; o vermelho fica só no que pede ação  |
| Fontes dentro do app, sem Google Fonts                  | Nenhum dado do visitante vai para terceiros               |
| Formulário de liberação no lugar do painel, sem rota    | Nenhuma tela do painel abre antes de publicar             |

Os registros completos estão nos [ADRs do nankora-api](https://github.com/jauregao/nankora-api/tree/main/docs/adr).
