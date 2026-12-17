#!/bin/bash
set -euo pipefail

dnf update -y
dnf install -y nginx awscli unzip

mkdir -p /var/www/routeride/releases /var/www/routeride/current
systemctl enable nginx
systemctl start nginx

cat > /etc/nginx/conf.d/routeride.conf <<'NGINX'
log_format routeride_json escape=json '{"time":"$time_iso8601","request_method":"$request_method","uri":"$uri","status":$status,"request_time":$request_time,"body_bytes_sent":$body_bytes_sent,"request_id":"$request_id"}';
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    root /var/www/routeride/current;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    access_log /var/log/nginx/routeride-access.log routeride_json;
    error_log /var/log/nginx/routeride-error.log warn;
}
NGINX

nginx -t
systemctl reload nginx