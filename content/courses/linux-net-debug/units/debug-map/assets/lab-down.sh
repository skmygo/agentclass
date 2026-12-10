#!/bin/sh
# 拆掉實驗室（容器與網路；映像 netlab:24.04 保留，要刪請 docker rmi netlab:24.04）
DOCKER="${DOCKER:-docker}"
$DOCKER rm -f client router web
$DOCKER network rm lan dmz
