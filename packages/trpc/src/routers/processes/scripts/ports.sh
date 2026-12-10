#!/bin/sh
if command -v ss >/dev/null 2>&1; then
  if [ "$(id -u)" -ne 0 ] && command -v sudo >/dev/null 2>&1; then
    sudo -n ss -tulpnH 2>/dev/null || ss -tulpnH 2>/dev/null
  else
    ss -tulpnH 2>/dev/null
  fi
fi
