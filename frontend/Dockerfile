FROM node:22-alpine AS base
WORKDIR /app

RUN apk add --no-cache libc6-compat openssl

COPY package.json package-lock.json* ./
RUN npm ci

COPY backend/prisma ./backend/prisma
COPY backend/worker ./backend/worker
COPY frontend ./frontend

RUN npx prisma generate --schema=backend/prisma/schema.prisma
RUN npm run build

EXPOSE 3000
CMD ["npm", "run", "start"]
