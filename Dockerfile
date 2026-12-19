FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY tsconfig.json vite.config.mjs api.mjs ledger.mjs ./
COPY shared ./shared
COPY web ./web
RUN npm run build

FROM node:24-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3144 EXPIM_ISOLATE=1 DATA_DIR=/data
COPY package.json package-lock.json .npmrc ./
RUN npm ci --omit=dev && mkdir -p /data && chown -R node:node /data /app
COPY --from=build /app/dist ./dist
COPY shared ./shared
COPY app.mjs api.mjs ledger.mjs ./
USER node
EXPOSE 3144
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3144)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "app.mjs"]
