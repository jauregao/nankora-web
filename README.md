# inkora-web

Front-end da Inkora. O back-end fica no repositório [inkora-api](https://github.com/jauregao/inkora-api).

> **Estado atual:** o projeto tem só o boilerplate do Angular. As telas e a integração abaixo são o que está planejado.

## Objetivo

Interface da plataforma de orçamento e agenda para tatuadores, com duas áreas:

- **Página pública:** o cliente calcula o orçamento, reserva um horário e envia o comprovante do sinal, sem criar conta.
- **Painel:** o tatuador faz login, define preços e agenda e valida os comprovantes.

## Tecnologias

| Área | Tecnologia |
|---|---|
| Framework | Angular 22, standalone components, Router |
| Linguagem e estilo | TypeScript 6, SCSS |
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

Testes:

```powershell
npm test
```

Build de produção, gerado em `dist/`:

```powershell
npm run build
```

## Arquitetura

```mermaid
flowchart TB
    cliente([Cliente]) --> publica[Página pública]
    tatuador([Tatuador]) --> painel[Painel]
    subgraph web[inkora-web / Angular]
        publica
        painel
    end
    publica --> gateway[Gateway YARP / BFF]
    painel --> gateway
    gateway --> keycloak[Keycloak]
    gateway --> servicos[Serviços do inkora-api]
```

## Principais decisões

| Decisão | Motivo |
|---|---|
| O navegador fala só com o Gateway | Um ponto de entrada para autenticação e limites de acesso |
| Login com Keycloak pelo BFF, sessão em cookie | Tokens não ficam expostos ao JavaScript |
| Cliente sem conta, com link mágico | Menos atrito para reservar |
| Sem renderização no servidor por enquanto | Projeto criado sem SSR, mais simples de hospedar |
| Sem tela de pagamento | O cliente só envia o comprovante |

Os registros completos estão nos [ADRs do inkora-api](https://github.com/jauregao/inkora-api/tree/main/docs/adr).
