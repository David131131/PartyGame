FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY --chown=node:node server.js lobbySync.js realtimeSync.js introductionGate.js introMediaServer.js ./
COPY --chown=node:node public/ ./public/
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4173
USER node
EXPOSE 4173
CMD ["node", "server.js"]
