#!/bin/sh
# 测试时代替 Edge 的无头 Chromium，用环境变量 CHROMIUM 指定程序。管道和资料夹参数照样由软件给
echo "$@" >> "$YIGAO_DATA.args"
exec "$CHROMIUM" --headless --single-process --no-zygote --disable-gpu --no-sandbox --no-proxy-server "$@"
