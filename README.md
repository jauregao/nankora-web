# nankora-web

Front-end da Nankora. O back-end fica no repositório [nankora-api](https://github.com/jauregao/nankora-api).

> **Estado atual:** telas mínimas, sem estilo, para validar a integração: reserva pública (`/ana`), login pelo gateway e lista de reservas do tatuador (`/painel`), paginada de 20 em 20. Orçamento, envio de comprovante e configuração de preços ainda não existem.

## Objetivo

Interface da plataforma de orçamento e agenda para tatuadores, com duas áreas:

- **Página pública:** o cliente calcula o orçamento, reserva um horário e envia o comprovante do sinal, sem criar conta.
- **Painel:** o tatuador faz login, define preços e agenda e valida os comprovantes.

## Tecnologias

| Área | Tecnologia |
|---|---|
| Framework | Angular 22, standalone components, Router |
| Linguagem e estilo | TypeScript 6, SCSS (ainda sem estilos) |
| Testes | Vitest com jsdom |
| Formatação | Prettier |

## Como executar

Requer Node.js 24 e npm 11.

```powershell
npm install
```

```powershell
npm start
```

A aplicação abre em `http://localhost:4200`.

Antes, suba a infraestrutura e os três serviços do [nankora-api](https://github.com/jauregao/nankora-api). Em desenvolvimento, `proxy.conf.json` encaminha `/v1`, `/bff` e o retorno do login ao gateway em `http://localhost:5253`, então o navegador vê uma origem só. O usuário de teste é `ana` ou `bruno`, com a senha `DEV_USER_PASSWORD` do `.env` da API.

Testes:

```powershell
npm test
```

Os testes de ponta a ponta das telas (Playwright) ficam no `nankora-api`, em `e2e/tests/6-telas.spec.ts`, porque precisam do ambiente inteiro. O CI de lá baixa este repositório no branch de mesmo nome.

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

| Decisão | Motivo |
|---|---|
| Caminhos relativos e proxy no desenvolvimento, sem CORS | Cookie de sessão na mesma origem |
| O navegador fala só com o Gateway | Um ponto de entrada para autenticação e limites de acesso |
| Login com Keycloak pelo BFF, sessão em cookie | Tokens não ficam expostos ao JavaScript |
| Cliente sem conta, com link mágico | Menos atrito para reservar |
| Sem renderização no servidor por enquanto | Projeto criado sem SSR, mais simples de hospedar |
| Sem tela de pagamento | O cliente só envia o comprovante |

Os registros completos estão nos [ADRs do nankora-api](https://github.com/jauregao/nankora-api/tree/main/docs/adr).
