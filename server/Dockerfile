# Build từ thư mục gốc repo:  docker build -f server/Dockerfile -t nckh-phishing-server .
# Chạy:                    docker run -p 8787:8787 -e NCKH_TOKEN=doi-ma-nay nckh-phishing-server
FROM node:22-alpine
WORKDIR /app
COPY extension/blocklist.js extension/detect.js ./extension/
COPY extension/vendor ./extension/vendor
COPY extension/data ./extension/data
COPY server ./server
ENV PORT=8787
EXPOSE 8787
CMD ["node", "server/server.mjs"]
