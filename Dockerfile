FROM node:22.23.1-bookworm-slim@sha256:6c74791e557ce11fc957704f6d4fe134a7bc8d6f5ca4403205b2966bd488f6b3
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DATA_DIR=/data
COPY package*.json ./
RUN npm ci --omit=dev && install -d -o node -g node /data
COPY public ./public
COPY migrations ./migrations
COPY src ./src
RUN npm run build
USER node
EXPOSE 3000
CMD ["node", "src/server.js"]
