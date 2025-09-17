###############################
# Base dependencies layer
###############################
FROM node:20-alpine AS deps
WORKDIR /app

# Install dependencies only (leveraging cache)
COPY package*.json ./
# Use npm ci for deterministic builds (expects a lockfile)
RUN npm ci

###############################
# Build stage
###############################
FROM node:20-alpine AS builder
WORKDIR /app
ENV NODE_ENV=production

# Accept backend URL at build time (injected by pipeline) so Next.js can inline it
ARG NEXT_PUBLIC_BACKEND_URL=https://pipelineloganalyzer-hmg5c7d8abgtfbf3.centralindia-01.azurewebsites.net
ENV NEXT_PUBLIC_BACKEND_URL=${NEXT_PUBLIC_BACKEND_URL}

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Build Next.js (generates .next)
RUN echo "NEXT_PUBLIC_BACKEND_URL during build: $NEXT_PUBLIC_BACKEND_URL" && npm run build

###############################
# Production runtime image
###############################
FROM node:20-alpine AS runner
WORKDIR /app
# Re-declare the build ARG so we can bake it into the final runtime image too.
# This ensures `docker run ...` and later `docker exec env` will show the value
# even if the hosting platform does not inject an App Setting at runtime.
ARG NEXT_PUBLIC_BACKEND_URL=https://pipelineloganalyzer-hmg5c7d8abgtfbf3.centralindia-01.azurewebsites.net
ENV NODE_ENV=production \
    PORT=80 \
    NEXT_PUBLIC_BACKEND_URL=${NEXT_PUBLIC_BACKEND_URL}

# Create non-root user
RUN addgroup -g 1001 -S nodejs && adduser -S nextjs -G nodejs -u 1001

# Copy standalone server output (contains required node_modules subset)
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

# Optionally add a minimal healthcheck (can be adjusted to a real route later)
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD wget -qO- http://127.0.0.1:$PORT || exit 1

USER nextjs
EXPOSE 80

CMD ["node", "server.js"]

