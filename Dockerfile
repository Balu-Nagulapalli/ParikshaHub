FROM node:20-slim
WORKDIR /app
COPY package.json tsconfig.base.json ./
COPY packages ./packages
COPY services ./services
COPY simulators ./simulators
COPY scenarios ./scenarios
RUN npm install --workspaces --include-workspace-root
ENV NODE_ENV=production
