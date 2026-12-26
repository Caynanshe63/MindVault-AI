# One image for the whole app: the Express API also serves the built React frontend.
# Works on any container host (Koyeb, Railway, Fly.io, a VPS...).

# ---- build ----
FROM node:24-slim AS build
# Same OpenSSL as the runtime image, so Prisma downloads the matching engine at install time
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# Frontend dependencies
COPY package.json package-lock.json ./
RUN npm ci

# Server dependencies (postinstall runs `prisma generate`, which needs the schema and config)
COPY server/package.json server/package-lock.json server/prisma.config.ts ./server/
COPY server/prisma ./server/prisma
RUN cd server && npm ci

# Sources, then build both apps
COPY . .
RUN npm run build && cd server && npm run build

# ---- runtime ----
FROM node:24-slim
# openssl and CA certificates for Prisma's migration engine talking TLS to the database
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
WORKDIR /app
# Owned by the unprivileged user: the Prisma CLI may write engine files at runtime
COPY --chown=node:node --from=build /app/dist ./dist
COPY --chown=node:node --from=build /app/server/package.json /app/server/prisma.config.ts ./server/
COPY --chown=node:node --from=build /app/server/prisma ./server/prisma
COPY --chown=node:node --from=build /app/server/node_modules ./server/node_modules
COPY --chown=node:node --from=build /app/server/dist ./server/dist

WORKDIR /app/server
USER node
EXPOSE 8000
ENV PORT=8000
# Applies pending migrations, then starts the server (serving ../dist as the frontend).
CMD ["npm", "run", "start:prod"]
