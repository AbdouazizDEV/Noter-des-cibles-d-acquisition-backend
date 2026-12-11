FROM node:22-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json .npmrc ./
RUN npm ci

COPY prisma ./prisma
COPY tsconfig.json tsconfig.build.json tsconfig.spec.json nest-cli.json ./
COPY src ./src
RUN npx prisma generate && npm run build

COPY docker-entrypoint.sh ./
ENV PORT=3000
EXPOSE 3000

CMD ["sh", "./docker-entrypoint.sh"]
