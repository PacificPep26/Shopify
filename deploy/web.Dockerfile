# Dựng một app web (admin hoặc storefront): docker build -f deploy/web.Dockerfile --build-arg APP=admin .
FROM node:22-alpine AS build
ARG APP
WORKDIR /repo
COPY package.json ./
COPY packages ./packages
COPY apps/admin/package.json apps/admin/
COPY apps/storefront/package.json apps/storefront/
COPY apps/api/package.json apps/api/
RUN npm install
COPY apps/${APP} apps/${APP}
RUN npm -w apps/${APP} run build

FROM nginx:1.27-alpine
ARG APP
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY deploy/security-headers.inc /etc/nginx/security-headers.inc
COPY --from=build /repo/apps/${APP}/dist /usr/share/nginx/html
