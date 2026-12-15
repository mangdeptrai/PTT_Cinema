import json
import urllib.request
import urllib.error

BASE = "http://127.0.0.1:5000"


def get(path):
    try:
        with urllib.request.urlopen(BASE + path, timeout=5) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, b""
    except Exception as e:
        return 0, str(e).encode()


print("== Kiểm tra trang và API ==")
for p in ["/", "/api/health", "/api/movies", "/api/featured",
          "/api/schedule", "/api/combos", "/api/promotions",
          "/api/ticket-prices"]:
    code, _ = get(p)
    print("OK  " if code == 200 else "LỖI", code, p)

print("\n== Kiểm tra ảnh poster từng phim ==")
code, body = get("/api/movies")
if code == 200:
    for m in json.loads(body)["movies"]:
        c, _ = get("/assets/" + m["image"])
        print("OK  " if c == 200 else "LỖI", c, m["title"], "->", m["image"])
else:
    print("Không lấy được danh sách phim, mã lỗi:", code)