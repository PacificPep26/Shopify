FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY apps/api/package.json ./
RUN npm install --omit=dev --workspaces=false
COPY apps/api/src ./src
COPY apps/api/skills ./skills
COPY apps/api/scripts/make-admin.mjs ./scripts/make-admin.mjs
USER node
EXPOSE 4000
HEALTHCHECK CMD wget -qO- http://localhost:4000/api/health || exit 1
CMD ["node", "src/server.js"]
