

#!/bin/bash

set -euo pipefail
 
# ==========================================

# RouteRide EC2 Automated Initialization

# ==========================================
 
exec > >(tee -a /var/log/routeride-bootstrap.log | logger -t routeride-bootstrap -s 2>/dev/console) 2>&1
 
echo "Starting RouteRide infrastructure setup"
 
REGION="ap-south-1"
 
# 1. Install required packages

dnf install -y nginx awscli-2 unzip
 
# 2. Install SSM Agent if not already available

if ! rpm -q amazon-ssm-agent >/dev/null 2>&1; then

    echo "Installing Amazon SSM Agent"
 
    dnf install -y \

      "https://s3.${REGION}.amazonaws.com/amazon-ssm-${REGION}/latest/linux_amd64/amazon-ssm-agent.rpm"

else

    echo "Amazon SSM Agent is already installed"

fi
 
# 3. Enable and start SSM Agent

systemctl enable --now amazon-ssm-agent

systemctl restart amazon-ssm-agent

systemctl is-active --quiet amazon-ssm-agent
 
echo "SSM Agent is running"
 
# 4. Create application directories

mkdir -p /var/www/routeride/releases

mkdir -p /var/www/routeride/current
 
chmod 755 /var/www/routeride

chmod 755 /var/www/routeride/current

chmod 755 /var/www/routeride/releases
 
# 5. Configure Nginx

cat > /etc/nginx/conf.d/routeride.conf <<'NGINX'

log_format routeride_json escape=json '{"time":"$time_iso8601","request_method":"$request_method","uri":"$uri","status":$status,"request_time":$request_time,"body_bytes_sent":$body_bytes_sent,"request_id":"$request_id"}';
 
server {

    listen 80 default_server;

    listen [::]:80 default_server;
 
    root /var/www/routeride/current;

    index index.html;
 
    location = /health {

        access_log off;

        default_type text/plain;

        return 200 "RouteRide infrastructure ready\n";

    }
 
    location / {

        try_files $uri $uri/ /index.html;

    }
 
    access_log /var/log/nginx/routeride-access.log routeride_json;

    error_log /var/log/nginx/routeride-error.log warn;

}

NGINX
 
# 6. Validate and start Nginx

nginx -t
 
systemctl enable nginx

systemctl restart nginx
 
# 7. Verify infrastructure health

curl --fail --max-time 10 http://localhost/health
 
# 8. Mark successful bootstrap

touch /var/lib/routeride-bootstrap-complete
 
echo "RouteRide infrastructure initialization completed"

 