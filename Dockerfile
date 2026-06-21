FROM node:20-alpine AS base
WORKDIR /app

# Install dependencies (including devDependencies for tsx)
COPY package.json package-lock.json ./
RUN npm ci

# Copy source files
COPY tsconfig.json ./
COPY server/ ./server/

# Expose the signal server port
EXPOSE ${PORT:-3001}

# Run the signal server with tsx
CMD ["npx", "tsx", "server/index.ts"]