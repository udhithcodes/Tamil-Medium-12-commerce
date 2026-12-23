FROM node:22-alpine AS base
WORKDIR /app

RUN apk add --no-cache libc6-compat openssl

COPY frontend/package.json frontend/package-lock.json* ./frontend/
WORKDIR /app/frontend
RUN npm ci

COPY backend /app/backend
COPY frontend /app/frontend

RUN npm run db:generate
RUN npm run build

EXPOSE 3000
CMD ["npm", "run", "start"]
