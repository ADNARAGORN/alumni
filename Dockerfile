# Production-ready Dockerfile (Coolify / Docker / VPS deploy)
FROM node:20-alpine

WORKDIR /app

# Bağımlılıkları önce kopyala (Docker layer cache ile hızlı CI/CD build)
COPY package*.json ./
RUN npm ci --omit=dev

# Uygulama kaynak kodlarını kopyala
COPY . .

# Log klasörünü hazırla
RUN mkdir -p logs

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["node", "server.js"]
