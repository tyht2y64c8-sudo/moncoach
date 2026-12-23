#!/usr/bin/env bash
cd "$(dirname "$0")"
docker rm -fv moncoach-db moncoach-auth moncoach-rest >/dev/null 2>&1
[ -f .gateway.pid ] && kill "$(cat .gateway.pid)" 2>/dev/null; rm -f .gateway.pid
true
