#!/bin/sh
# 测试时代替 Edge。装了 Chromium 就用它（环境变量 CHROMIUM 指定程序），没有就用 fake-edge 里的小窗口
echo "$@" >> "$YIGAO_DATA.args"
if [ -n "$CHROMIUM" ]; then exec "$CHROMIUM" --headless --single-process --no-zygote --disable-gpu --no-sandbox --no-proxy-server "$@"; fi
here=$(dirname "$0")
exec "$here/../node_modules/electron/dist/electron" "$here/fake-edge" --no-sandbox --no-proxy-server "$@"
