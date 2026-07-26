#!/usr/bin/env python3
"""本機測試用靜態伺服器。跟 `python3 -m http.server` 唯一的差別是每個回應都會
帶上 no-store，強制瀏覽器每次都重新下載檔案，避免改完程式碼卻還吃到舊版快取。"""
import http.server
import sys


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    http.server.test(HandlerClass=NoCacheHandler, port=port)
