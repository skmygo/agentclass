#!/bin/sh
# Linux 網路除錯課的實驗室：client —— router —— web
#   lan 192.168.77.0/24：client 192.168.77.10、router 192.168.77.254（也是 DNS 伺服器）
#   dmz 192.168.88.0/24：router 192.168.88.254、web 192.168.88.20（nginx ＋ Python 後端）
# 需要 Docker 28 以上（Linux 主機）。拆掉實驗室：sh lab-down.sh
# 要用別的 docker 指令（例如 podman、sudo docker）時：DOCKER="sudo docker" sh lab-up.sh
set -e
DOCKER="${DOCKER:-docker}"
mkdir -p netlab

# 1. 映像：Ubuntu 24.04 加上這門課用到的網路工具
cat > netlab/Dockerfile <<'EOF'
FROM ubuntu:24.04
RUN apt-get update \
 && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    iproute2 iputils-ping iputils-tracepath netcat-openbsd dnsutils curl ca-certificates \
    tcpdump iptables dnsmasq-base nginx-light python3 procps less \
 && rm -rf /var/lib/apt/lists/*
EOF
$DOCKER build -t netlab:24.04 netlab

# 2. 設定檔：先寫在本機 netlab/，等一下用 docker cp 放進容器
cat > netlab/lab.hosts <<'EOF'
192.168.77.254 router.lab
192.168.77.10  client.lab
192.168.88.20  web.lab
192.168.88.20  shop.lab
EOF
cat > netlab/web.conf <<'EOF'
server {
    listen 80 default_server;
    server_name web.lab;
    root /var/www/html;
    index index.html;
    location /api/ {
        proxy_pass http://127.0.0.1:8080/;
        proxy_read_timeout 3s;
    }
}
server {
    listen 80;
    server_name shop.lab;
    root /var/www/shop;
    index index.html;
}
EOF
cat > netlab/app.py <<'EOF'
# 實驗用的後端：/hello 立即回應、/slow 等 2 秒、/stuck 等 10 秒
import json, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

class H(BaseHTTPRequestHandler):
    def do_GET(self):
        wait = {"/slow": 2, "/stuck": 10}.get(self.path, 0)
        time.sleep(wait)
        body = json.dumps({"path": self.path, "waited": wait}).encode() + b"\n"
        self.send_response(200 if self.path in ("/hello", "/slow", "/stuck") else 404)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def log_message(self, *a):
        pass

ThreadingHTTPServer(("127.0.0.1", 8080), H).serve_forever()
EOF

# 3. 兩個網段。trusted_host_interfaces 讓 Docker 放行「經 router 轉送、跨兩個 bridge」的封包
$DOCKER network create --subnet 192.168.77.0/24 \
  -o com.docker.network.bridge.name=aclab-lan -o com.docker.network.bridge.trusted_host_interfaces=aclab-dmz lan
$DOCKER network create --subnet 192.168.88.0/24 \
  -o com.docker.network.bridge.name=aclab-dmz -o com.docker.network.bridge.trusted_host_interfaces=aclab-lan dmz

# 4. 三台機器（NET_ADMIN 才能改路由、防火牆、tc；NET_RAW 給 ping 與 tcpdump）
$DOCKER run -d --name router --hostname router --network lan --ip=192.168.77.254 \
  --sysctl net.ipv4.ip_forward=1 --cap-add NET_ADMIN --cap-add NET_RAW netlab:24.04 sleep infinity
$DOCKER network connect --ip=192.168.88.254 dmz router
$DOCKER run -d --name client --hostname client --network lan --ip=192.168.77.10 \
  --cap-add NET_ADMIN --cap-add NET_RAW netlab:24.04 sleep infinity
$DOCKER run -d --name web --hostname web --network dmz --ip=192.168.88.20 \
  --cap-add NET_ADMIN --cap-add NET_RAW netlab:24.04 sleep infinity

# 5. 路由：client 與 web 都把 router 當預設閘道；DNS 一律問 router
$DOCKER exec client ip route replace default via 192.168.77.254
$DOCKER exec web ip route replace default via 192.168.88.254
for c in client router web; do
  $DOCKER exec "$c" sh -c 'printf "nameserver 192.168.77.254\nsearch lab\n" > /etc/resolv.conf'
done

# 6. router：dnsmasq 負責 .lab 網域
$DOCKER cp netlab/lab.hosts router:/etc/lab.hosts
$DOCKER exec router dnsmasq --no-resolv --no-hosts --addn-hosts=/etc/lab.hosts --local=/lab/ \
  --domain=lab --listen-address=192.168.77.254 --bind-interfaces

# 7. web：nginx（web.lab、shop.lab 兩個站，/api/ 轉給 127.0.0.1:8080 的 Python 後端）
$DOCKER cp netlab/web.conf web:/etc/nginx/sites-available/default
$DOCKER cp netlab/app.py web:/opt/app.py
$DOCKER exec web sh -c 'sed -i "s/^worker_processes .*/worker_processes 2;/" /etc/nginx/nginx.conf
  mkdir -p /var/www/shop
  echo "hello from web.lab" > /var/www/html/index.html
  echo "welcome to shop.lab" > /var/www/shop/index.html
  rm -f /var/www/html/index.nginx-debian.html
  nginx'
$DOCKER exec -d web python3 /opt/app.py

echo "實驗室已就緒。試試：docker exec client curl -sS http://web.lab/"
