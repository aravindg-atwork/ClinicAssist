# Built from the repository's top folder, because the typed client sits in packages/.
FROM node:24-alpine AS build
WORKDIR /src/apps/web
COPY apps/web/package.json apps/web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY packages/client/api.d.ts /src/packages/client/
COPY apps/web ./
RUN npm run build

FROM caddy:2-alpine
COPY apps/web/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /src/apps/web/dist /srv
EXPOSE 8080
