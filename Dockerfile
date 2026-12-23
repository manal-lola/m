FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY frontend/package.json frontend/package-lock.json frontend/
COPY backend/package.json backend/package-lock.json backend/
RUN npm ci --prefix frontend --no-audit --no-fund && npm ci --prefix backend --omit=dev --no-audit --no-fund
COPY frontend/ frontend/
COPY backend/ backend/
COPY database/ database/
RUN npm test --prefix backend
RUN node --test frontend/tests/*.test.js
RUN npm run build --prefix frontend
FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production DATABASE_PATH=/data/moneta.db
COPY --from=build /app/backend/node_modules backend/node_modules
COPY --from=build /app/frontend/dist frontend/dist
COPY backend/ backend/
COPY database/ database/
RUN mkdir -p /data
CMD ["node","backend/src/server.js"]
