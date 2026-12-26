FROM node:24-bookworm-slim
WORKDIR /workspace
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
COPY apps/api/package.json apps/api/package.json
COPY packages/contracts/package.json packages/contracts/package.json
RUN npm ci --no-audit --no-fund
COPY . .
ENV INTERNAL_API=http://api:4000
RUN npm run build
USER node
CMD ["npm","run","web"]
