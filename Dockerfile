# syntax=docker/dockerfile:1
# One Dockerfile, three uses:
#   1. CI:     docker build --target site --build-arg VITE_REGION=uk --output type=local,dest=dist/uk .
#              (exports the static files that are uploaded to S3)
#   2. Local:  docker build --build-arg VITE_REGION=global -t lflauto . && docker run -p 8080:80 lflauto
#   3. Anywhere else that runs containers, if the site ever moves off S3.

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .

ARG VITE_REGION=uk
ARG VITE_EMAILJS_SERVICE_ID=""
ARG VITE_EMAILJS_TEMPLATE_ID=""
ARG VITE_EMAILJS_PUBLIC_KEY=""
ARG VITE_GA_MEASUREMENT_ID=""
ENV VITE_REGION=$VITE_REGION \
    VITE_EMAILJS_SERVICE_ID=$VITE_EMAILJS_SERVICE_ID \
    VITE_EMAILJS_TEMPLATE_ID=$VITE_EMAILJS_TEMPLATE_ID \
    VITE_EMAILJS_PUBLIC_KEY=$VITE_EMAILJS_PUBLIC_KEY \
    VITE_GA_MEASUREMENT_ID=$VITE_GA_MEASUREMENT_ID
RUN npx vite build --outDir /out

# Just the built files, for `--output type=local`.
FROM scratch AS site
COPY --from=build /out /

# Default target: nginx serving the site, with SPA routing.
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /out /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
