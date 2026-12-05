FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ARG VITE_PAYMENTS_URL=http://localhost:3001
ARG VITE_GATEWAY_URL=http://localhost:4001
ENV VITE_PAYMENTS_URL=$VITE_PAYMENTS_URL
ENV VITE_GATEWAY_URL=$VITE_GATEWAY_URL
RUN pnpm build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
