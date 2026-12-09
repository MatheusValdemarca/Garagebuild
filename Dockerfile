FROM node:22-slim

# Ferramentas de compilação caso bcrypt ou better-sqlite3 precisem compilar módulo nativo
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Instala apenas dependências de produção usando o package-lock.json
COPY package*.json ./
RUN npm ci --omit=dev

# Copia o restante do código da aplicação
COPY . .

# Garante a pasta onde o volume do SQLite será montado no Docker Compose
RUN mkdir -p /app/data

EXPOSE 3000

CMD ["npm", "start"]