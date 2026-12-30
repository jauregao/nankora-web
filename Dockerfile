FROM node:24-alpine AS build
WORKDIR /app
RUN npm install -g npm@11.19.0
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
# O servidor gerado já leva as dependências dentro.
COPY --from=build /app/dist/nankora-web ./
USER node
EXPOSE 4000
CMD ["node", "server/server.mjs"]
