# Build with the repository root as context:
#   docker build -f apps/api/Dockerfile .
FROM node:26-alpine AS build
WORKDIR /repo
COPY package.json yarn.lock .yarnrc .yarnrc.yml ./
COPY .yarn ./.yarn
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN npm install -g corepack@latest && \
    corepack enable && \
    corepack prepare yarn@stable --activate && apk add --no-cache git && yarn --frozen-lockfile
COPY apps/api apps/api
RUN yarn workspace tell-me-everything-api compile

FROM node:26-alpine AS deps
WORKDIR /repo
COPY package.json yarn.lock .yarnrc .yarnrc.yml ./
COPY .yarn ./.yarn
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
RUN npm install -g corepack@latest && \
    corepack enable && \
    corepack prepare yarn@stable --activate && apk add --no-cache git && yarn --frozen-lockfile --production && yarn cache clean

FROM node:26-alpine AS runner
# app-root.ts resolves config/ and public/ relative to /app
WORKDIR /app
COPY --from=deps /repo/node_modules /app/node_modules
COPY --from=build /repo/apps/api/lib /app/lib
COPY apps/api/package.json /app/package.json
COPY apps/api/public /app/public
COPY apps/api/config /app/config
RUN adduser -D tmea && chown -R tmea /app
USER tmea
ENV NODE_ENV=production
CMD [ "node", "lib/" ]
