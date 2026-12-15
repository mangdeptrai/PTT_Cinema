import os
from pathlib import Path
from datetime import timedelta
from functools import wraps

import mysql.connector

from dotenv import load_dotenv
from flask import Flask, jsonify, request, session, g, send_from_directory, abort
from werkzeug.exceptions import HTTPException
from werkzeug.security import check_password_hash, safe_join


# =====================================
# CẤU HÌNH
# =====================================

BASE_DIR = Path(__file__).resolve().parent

load_dotenv(BASE_DIR / ".env")

SECRET_KEY = os.getenv("SESSION_SECRET", "")

if len(SECRET_KEY) < 32:
    raise RuntimeError(
        "Hãy thêm SESSION_SECRET ít nhất 32 ký tự vào file .env"
    )

PORT = int(os.getenv("PORT", "5000"))
PUBLIC_BASE_URL = os.getenv("PUBLIC_BASE_URL", f"http://localhost:{PORT}").rstrip("/")

app = Flask(
    __name__,
    static_folder=str(BASE_DIR / "public"),
    static_url_path="",
)

app.config.update(
    SECRET_KEY=SECRET_KEY,
    SESSION_COOKIE_NAME="ptt_session",
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=PUBLIC_BASE_URL.startswith("https://"),
    PERMANENT_SESSION_LIFETIME=timedelta(hours=8),
    MAX_CONTENT_LENGTH=20 * 1024,
)


# =====================================
# KẾT NỐI MYSQL
# =====================================

def get_db():
    if "db" not in g:
        g.db = mysql.connector.connect(
            host=os.getenv("DB_HOST", "127.0.0.1"),
            port=int(os.getenv("DB_PORT", "3306")),
            user=os.getenv("DB_USER", "root"),
            password=os.getenv("DB_PASSWORD", ""),
            database=os.getenv("DB_NAME", "cinema_booking"),
            charset="utf8mb4",
            connection_timeout=5,
        )

    return g.db

@app.teardown_appcontext
def close_db(error=None):
    connection = g.pop("db", None)

    if connection is not None:
        connection.close()


def fetch_all(sql, params=()):
    cursor = get_db().cursor(dictionary=True)

    try:
        cursor.execute(sql, params)
        return cursor.fetchall()
    finally:
        cursor.close()


def fetch_one(sql, params=()):
    rows = fetch_all(sql, params)

    return rows[0] if rows else None


# =====================================
# THÔNG TIN NGƯỜI DÙNG
# =====================================

ROLE_MAP = {
    "Admin": "admin",
    "Nhân viên": "staff",
    "Khách hàng": "customer",
}


def public_user(user):
    birthday = user.get("date_of_birth")

    return {
        "id": user["id"],

        "name": user["full_name"],

        "email": user["email"],
        "phone": user.get("phone") or "",

        "birthday": (
            birthday.isoformat()
            if birthday
            else ""
        ),

        "role": ROLE_MAP.get(user["role"], "customer"),
        "hasPassword": bool(user.get("password_hash")),
    }


def find_user(user_id):
    return fetch_one(
        """
        SELECT *,
            (
                locked_until IS NOT NULL
                AND locked_until > NOW()
            ) AS temporarily_locked
        FROM users
        WHERE id = %s
        """,
        (user_id,),
    )


def is_locked(user):
    return (
        user["status"] != "Hoạt động"
        or bool(user.get("temporarily_locked"))
    )


def login_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        user_id = session.get("user_id")

        if not user_id:
            return jsonify({
                "message": "Bạn chưa đăng nhập."
            }), 401

        user = find_user(user_id)

        if not user or is_locked(user):
            session.clear()

            return jsonify({
                "message": "Tài khoản bị khóa hoặc không tồn tại."
            }), 403

        g.current_user = user

        return view(*args, **kwargs)

    return wrapped


# =====================================
# KIỂM TRA NGUỒN YÊU CẦU
# =====================================

@app.before_request
def check_origin():
    if request.method in {"GET", "HEAD", "OPTIONS"}:
        return None

    origin = request.headers.get("Origin")

    allowed_origins = {
        f"http://localhost:{PORT}",
        f"http://127.0.0.1:{PORT}",
        PUBLIC_BASE_URL,
    }

    if origin and origin not in allowed_origins:
        return jsonify({
            "message": "Hãy mở website từ server Flask."
        }), 403


@app.after_request
def disable_api_cache(response):
    if request.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"

    return response


# =====================================
# TRANG CHỦ
# =====================================

@app.get("/")
def home():
    return app.send_static_file("index.html")
# =====================================
# ẢNH POSTER, ICON (public/assets)
# =====================================

@app.get("/assets/<path:filename>")
def assets_files(filename):
    for folder in (BASE_DIR / "assets", BASE_DIR / "public" / "assets"):
        path = safe_join(str(folder), filename)
        if path and os.path.isfile(path):
            return send_from_directory(str(folder), filename)
    abort(404)

# =====================================
# KIỂM TRA KẾT NỐI DATABASE
# =====================================

@app.get("/api/health")
def health():
    result = fetch_one(
        "SELECT COUNT(*) AS total FROM users"
    )

    return jsonify({
        "ok": True,
        "database": os.getenv("DB_NAME", "cinema_booking"),
        "users": result["total"],
    })


# =====================================
# ĐĂNG NHẬP
# =====================================

@app.post("/api/auth/login")
def login():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "message": "Dữ liệu không hợp lệ."
        }), 400

    email = data.get("email")
    password = data.get("password")

    if (
        not isinstance(email, str)
        or not isinstance(password, str)
        or not email.strip()
        or not password
        or len(email) > 100
        or len(password) > 256
    ):
        return jsonify({
            "message": "Email hoặc mật khẩu không hợp lệ."
        }), 400

    user = fetch_one(
        """
        SELECT *,
            (
                locked_until IS NOT NULL
                AND locked_until > NOW()
            ) AS temporarily_locked
        FROM users
        WHERE email = %s OR phone = %s
        LIMIT 1
        """,
        (email.strip().lower(), email.strip()),
    )

    password_matches = False

    if user and user.get("password_hash"):
        try:
            password_matches = check_password_hash(
                user["password_hash"],
                password,
            )
        except (ValueError, TypeError):
            password_matches = False

    if user and is_locked(user):
        return jsonify({"message": "Tài khoản đang bị khóa."}), 403

    if not password_matches:
        if user:
            connection = get_db()
            with connection.cursor() as cursor:
                cursor.execute("""UPDATE users SET
                    failed_attempts=CASE WHEN locked_until IS NOT NULL AND locked_until<=NOW() THEN 1 ELSE failed_attempts+1 END,
                    locked_until=CASE WHEN failed_attempts>=5 THEN NOW()+INTERVAL 15 MINUTE ELSE NULL END
                    WHERE id=%s AND status='Hoạt động' AND (locked_until IS NULL OR locked_until<=NOW())""", (user["id"],))
                connection.commit()
        return jsonify({
            "message": "Email hoặc mật khẩu không chính xác."
        }), 401

    if is_locked(user):
        return jsonify({
            "message": "Tài khoản đang bị khóa."
        }), 403

    connection = get_db()
    cursor = connection.cursor()

    try:
        cursor.execute(
            """
            UPDATE users
            SET
                last_login_at = NOW(),
                failed_attempts = 0, locked_until = NULL
            WHERE id = %s
            """,
            (user["id"],),
        )

        connection.commit()

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()

    session.clear()
    session["user_id"] = user["id"]
    session.permanent = True

    return jsonify({
        "user": public_user(user)
    })


# =====================================
# TÀI KHOẢN ĐANG ĐĂNG NHẬP
# =====================================

@app.get("/api/auth/me")
@login_required
def me():
    return jsonify({
        "user": public_user(g.current_user)
    })


# =====================================
# ĐĂNG XUẤT
# =====================================

@app.post("/api/auth/logout")
def logout():
    session.clear()

    return jsonify({
        "ok": True
    })


# =====================================
# DANH SÁCH PHIM
# =====================================

@app.get("/api/movies")
def movies():
    rows = fetch_all(
        """
        SELECT
            id,
            title,
            genre,
            language,
            duration_minutes,
            release_date,
            director,
            actors,
            description,
            age_rating,
            poster_url, trailer_url,
            status,
            (
                SELECT ROUND(AVG(r.stars), 1) FROM reviews r
                WHERE r.movie_id = movies.id AND r.status = 'Đã duyệt'
            ) AS rating,
            (
                SELECT COUNT(*) FROM reviews r
                WHERE r.movie_id = movies.id AND r.status = 'Đã duyệt'
            ) AS review_count
        FROM movies
        WHERE status <> 'Ngừng chiếu'
        ORDER BY release_date DESC
        """
    )

    result = []

    for movie in rows:
        poster = movie.get("poster_url") or ""

        result.append({
            "id": movie["id"],
            "title": movie["title"],
            "genre": movie["genre"],
            "language": movie["language"],

            "duration": movie["duration_minutes"],
            "release": movie["release_date"].isoformat(),

            "director": movie["director"],
            "actors": movie["actors"],
            "description": movie["description"] or "",

            "ageRating": movie["age_rating"],
            "rating": (
                float(movie["rating"])
                if movie.get("rating") is not None
                else None
            ),
            "reviewCount": int(movie.get("review_count") or 0),
            "status": movie["status"],
            "trailer": movie.get("trailer_url") or "",

            "image": (
                poster.rsplit("/", 1)[-1]
                if poster
                else "missing-poster.jpg"
            ),
        })

    return jsonify({
        "movies": result
    })


# =====================================
# QUẢN TRỊ: DANH SÁCH NGƯỜI DÙNG
# =====================================

@app.get("/api/admin/users")
@login_required
def admin_users():
    if g.current_user["role"] != "Admin":
        return jsonify({
            "message": "Chỉ Admin được truy cập."
        }), 403

    users = fetch_all(
        """
        SELECT
            id,
            full_name,
            email,
            phone,
            role,
            status
        FROM users
        ORDER BY id
        """
    )

    return jsonify({
        "users": users
    })


# =====================================
# PHIM NỔI BẬT (DOANH THU CAO NHẤT TỪ SQL)
# =====================================

@app.get("/api/movies/<int:movie_id>/reviews")
def public_reviews(movie_id):
    rows=fetch_all("""SELECT r.stars,r.comment,r.created_at,u.full_name FROM reviews r JOIN users u ON u.id=r.user_id JOIN movies m ON m.id=r.movie_id WHERE r.movie_id=%s AND r.status='Đã duyệt' AND m.status<>'Ngừng chiếu' ORDER BY r.id DESC LIMIT 50""",(movie_id,))
    return jsonify(reviews=[{"stars":r['stars'],"comment":r['comment'] or '',"name":r['full_name'],"date":r['created_at'].date().isoformat()} for r in rows])


@app.get("/api/featured")
def featured_movies():
    rows = fetch_all(
        """
        SELECT
            m.id,
            m.title,
            m.genre,
            m.description,
            m.poster_url,
            COALESCE(SUM(
                CASE WHEN b.status = 'Đã thanh toán'
                     THEN b.total_amount ELSE 0 END
            ), 0) AS revenue
        FROM movies m
        LEFT JOIN showtimes s ON s.movie_id = m.id
        LEFT JOIN bookings b ON b.showtime_id = s.id
        WHERE m.status = 'Đang chiếu'
        GROUP BY m.id, m.title, m.genre, m.description, m.poster_url
        ORDER BY revenue DESC, m.release_date DESC
        LIMIT 3
        """
    )

    result = []

    for row in rows:
        poster = row.get("poster_url") or ""

        result.append({
            "id": row["id"],
            "title": row["title"],
            "genre": row["genre"],
            "description": row["description"] or "",
            "revenue": int(row["revenue"] or 0),
            "image": (
                poster.rsplit("/", 1)[-1]
                if poster
                else "missing-poster.jpg"
            ),
        })

    return jsonify({"featured": result})


# =====================================
# RẠP VÀ LỊCH CHIẾU (TỪ SQL)
# =====================================

@app.get("/api/schedule")
def schedule():
    cinemas = fetch_all(
        """
        SELECT id, name, address, phone
        FROM cinemas
        WHERE status = 'Hoạt động'
        ORDER BY id
        """
    )

    showtimes = fetch_all(
        """
        SELECT
            s.id,
            s.movie_id,
            s.start_time,
            s.end_time,
            s.format,
            r.name AS room,
            c.id AS cinema_id,
            c.name AS cinema,
            (
                SELECT COUNT(*) FROM seats st
                WHERE st.room_id = r.id AND st.is_blocked = 0
            ) AS total_seats,
            (
                SELECT COUNT(*) FROM showtime_seats ss
                WHERE ss.showtime_id = s.id
                  AND (ss.status='Đã bán' OR (ss.status='Đang giữ'
                    AND (ss.held_until IS NULL OR ss.held_until>NOW())))
            ) AS used_seats
        FROM showtimes s
        JOIN rooms r ON r.id = s.room_id
        JOIN cinemas c ON c.id = r.cinema_id
        JOIN movies m ON m.id = s.movie_id
        WHERE s.status = 'Mở bán'
          AND s.start_time > NOW()
          AND c.status = 'Hoạt động'
          AND m.status <> 'Ngừng chiếu'
        ORDER BY s.start_time
        """
    )

    return jsonify({
        "cinemas": [
            {
                "id": c["id"],
                "name": c["name"],
                "address": c["address"],
                "phone": c["phone"] or "",
            }
            for c in cinemas
        ],
        "showtimes": [
            {
                "id": s["id"],
                "movieId": s["movie_id"],
                "cinemaId": s["cinema_id"],
                "cinema": s["cinema"],
                "room": s["room"],
                "format": s["format"],
                "date": s["start_time"].strftime("%Y-%m-%d"),
                "time": s["start_time"].strftime("%H:%M"),
                "endTime": s["end_time"].strftime("%H:%M"),
                "free": max(
                    0,
                    int(s["total_seats"]) - int(s["used_seats"]),
                ),
            }
            for s in showtimes
        ],
    })


# =====================================
# COMBO, KHUYẾN MÃI, GIÁ VÉ, SƠ ĐỒ GHẾ (TỪ SQL)
# =====================================

@app.get("/api/combos")
def combos_list():
    rows = fetch_all(
        """
        SELECT id, name, components, price, image_url
        FROM combos
        WHERE status = 'Đang bán'
        ORDER BY id
        """
    )

    return jsonify({
        "combos": [
            {
                "id": r["id"],
                "name": r["name"],
                "description": r["components"] or "",
                "price": int(r["price"]),
                "image": r["image_url"] or "",
            }
            for r in rows
        ]
    })


@app.get("/api/promotions")
def promotions_list():
    rows = fetch_all(
        """
        SELECT id, code, discount_type, discount_value,
               min_order_amount, end_date
        FROM promotions
        WHERE status = 'Hoạt động'
          AND NOW() BETWEEN start_date AND end_date
          AND (max_uses IS NULL OR used_count < max_uses)
        ORDER BY id
        """
    )

    return jsonify({
        "promotions": [
            {
                "id": r["id"],
                "code": r["code"],
                "type": (
                    "percent"
                    if r["discount_type"] == "Phần trăm"
                    else "amount"
                ),
                "value": float(r["discount_value"]),
                "minOrder": int(r["min_order_amount"]),
                "endDate": r["end_date"].strftime("%Y-%m-%d"),
            }
            for r in rows
        ]
    })


@app.get("/api/ticket-prices")
def ticket_prices():
    rows = fetch_all(
        """
        SELECT seat_type, day_type, format, price,
               TIME_FORMAT(time_from, '%H:%i') AS time_from,
               TIME_FORMAT(time_to, '%H:%i') AS time_to,
               effective_from
        FROM ticket_prices
        ORDER BY effective_from DESC, id
        """
    )

    return jsonify({
        "prices": [
            {
                "seatType": r["seat_type"],
                "dayType": r["day_type"],
                "format": r["format"],
                "price": int(r["price"]),
                "timeFrom": r["time_from"],
                "timeTo": r["time_to"],
                "effectiveFrom": r["effective_from"].strftime("%Y-%m-%d"),
            }
            for r in rows
        ]
    })


@app.get("/api/showtimes/<int:showtime_id>/seats")
def showtime_seats(showtime_id):
    showtime = fetch_one(
        """
        SELECT s.id, s.format, s.room_id, s.start_time>NOW() AS future
        FROM showtimes s JOIN rooms r ON r.id=s.room_id JOIN cinemas c ON c.id=r.cinema_id
        JOIN movies m ON m.id=s.movie_id
        WHERE s.id = %s AND s.status='Mở bán' AND c.status='Hoạt động' AND m.status<>'Ngừng chiếu' 
        """,
        (showtime_id,),
    )

    if not showtime:
        return jsonify({"message": "Không tìm thấy suất chiếu."}), 404

    if not showtime["future"]:
        return jsonify({
            "message": "Suất chiếu này đã qua, không thể đặt vé."
        }), 410

    rows = fetch_all(
        """
        SELECT
            st.id,
            st.row_label,
            st.seat_number,
            st.seat_type,
            st.is_blocked,
            CASE
                WHEN EXISTS (
                    SELECT 1 FROM tickets t JOIN bookings b ON b.id=t.booking_id
                    WHERE t.showtime_id=%s AND t.seat_id=st.id AND b.status='Đã thanh toán'
                      AND t.status IN ('Chưa sử dụng','Đã sử dụng')
                ) THEN 'Đã bán'
                WHEN ss.status = 'Đang giữ'
                     AND ss.held_until IS NOT NULL
                     AND ss.held_until <= NOW() THEN 'Trống'
                ELSE COALESCE(ss.status, 'Trống')
            END AS status
        FROM seats st
        LEFT JOIN showtime_seats ss
               ON ss.seat_id = st.id AND ss.showtime_id = %s
        WHERE st.room_id = %s
        ORDER BY st.row_label, st.seat_number
        """,
        (showtime_id, showtime_id, showtime["room_id"]),
    )

    return jsonify({
        "showtimeId": showtime_id,
        "format": showtime["format"],
        "seats": [
            {
                "id": r["id"],
                "row": r["row_label"],
                "number": r["seat_number"],
                "type": r["seat_type"],
                "status": (
                    "Đã khóa" if r["is_blocked"] else r["status"]
                ),
            }
            for r in rows
        ],
    })


@app.get("/api/notifications")
@login_required
def my_notifications():
    rows = fetch_all(
        """
        SELECT id, type, content, status, created_at
        FROM notifications
        WHERE recipient_id = %s AND status = 'Đã gửi'
        ORDER BY created_at DESC
        LIMIT 50
        """,
        (g.current_user["id"],),
    )

    return jsonify({
        "notifications": [
            {
                "id": r["id"],
                "type": r["type"],
                "content": r["content"],
                "createdAt": r["created_at"].strftime("%d/%m/%Y %H:%M"),
            }
            for r in rows
        ]
    })


# =====================================
# XỬ LÝ LỖI MYSQL
# =====================================

@app.errorhandler(mysql.connector.Error)
def database_error(error):
    app.logger.error(
        "Lỗi MySQL %s: %s",
        error.errno,
        error.msg,
    )

    return jsonify({
        "message": (
            "Không thể thao tác với MySQL. "
            "Xem lỗi trong Terminal."
        )
    }), 503


# =====================================
# KHỞI ĐỘNG SERVER
# =====================================
@app.errorhandler(HTTPException)
def json_error(error):
    if request.path.startswith("/api/"):
        return jsonify(message=error.description),error.code
    return error


from admin_console import register_console
from booking_flow import register_booking_flow
from customer_accounts import register_customer_accounts
from staff_console import register_staff
from ticket_email import deliver_ticket


def send_ticket(booking_id):
    try:
        user = fetch_one("""
            SELECT b.booking_code,b.user_id,u.email FROM bookings b JOIN users u ON u.id=b.user_id
            WHERE b.id=%s AND b.status='Đã thanh toán'
        """,(booking_id,))
        if user:
            return deliver_ticket(get_db,user,PUBLIC_BASE_URL)
    except mysql.connector.Error:
        if "db" in g:
            g.db.rollback()
        app.logger.exception("Không ghi được thông tin gửi vé cho đơn %s",booking_id)
        return False


register_customer_accounts(app,get_db,fetch_one,find_user,public_user,login_required,is_locked,PUBLIC_BASE_URL)
expire_bookings = register_booking_flow(app,get_db,fetch_all,fetch_one,login_required,send_ticket)
register_console(app,get_db,fetch_all,fetch_one,login_required,expire_bookings)
register_staff(app,get_db,fetch_all,fetch_one,login_required,expire_bookings,send_ticket)
if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=PORT,
        debug=False,
    )