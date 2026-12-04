import io
import os
import re

from datetime import date, datetime, time, timedelta
from decimal import Decimal, InvalidOperation
from functools import wraps

import mysql.connector

from flask import request, jsonify, g, abort, send_file
from werkzeug.exceptions import HTTPException
from werkzeug.security import generate_password_hash


# Tên bảng và các trường được phép sửa.
SPECS = {
    "movies": (
        "movies",
        "title genre language duration_minutes release_date "
        "director actors description age_rating poster_url "
        "trailer_url status",
        "",
    ),
    "cinemas": (
        "cinemas",
        "name address phone status",
        "",
    ),
    "rooms": (
        "rooms",
        "cinema_id name room_type",
        "",
    ),
    "showtimes": (
        "showtimes",
        "movie_id room_id start_time end_time format status",
        "",
    ),
    "prices": (
        "ticket_prices",
        "seat_type day_type time_from time_to format price effective_from",
        "",
    ),
    "combos": (
        "combos",
        "name components price image_url status",
        "",
    ),
    "promotions": (
        "promotions",
        "code discount_type discount_value min_order_amount "
        "start_date end_date max_uses target_audience status",
        "used_count",
    ),
    "reviews": (
        "reviews",
        "status reject_reason",
        "user_id movie_id stars comment created_at",
    ),
    "users": (
        "users",
        "full_name email phone role status",
        "",
    ),
    "orders": (
        "bookings",
        "",
        "booking_code user_id showtime_id total_amount status created_at",
    ),
}


def clean(value):
    """Chuyển dữ liệu MySQL sang dữ liệu JSON."""

    if isinstance(value, (date, datetime, time)):
        return value.isoformat()

    if isinstance(value, timedelta):
        return str(value)

    if isinstance(value, Decimal):
        return float(value)

    if isinstance(value, list):
        return [clean(item) for item in value]

    if isinstance(value, dict):
        return {
            key: clean(item)
            for key, item in value.items()
        }

    return value


def register_console(
    app,
    get_db,
    fetch_all,
    fetch_one,
    login_required,
    expire_bookings,
):
    def admin_only(view):
        @wraps(view)
        @login_required
        def checked(*args, **kwargs):
            if g.current_user["role"] != "Admin":
                abort(
                    403,
                    description="Chỉ Admin được truy cập.",
                )

            return view(*args, **kwargs)

        return checked

    def spec(name):
        if name not in SPECS:
            abort(404)

        table, editable, extra = SPECS[name]

        schema = {
            column["Field"]: column
            for column in fetch_all(
                "SHOW FULL COLUMNS FROM `" + table + "`"
            )
        }

        fields = []

        for key in editable.split():
            column = schema[key]
            column_type = column["Type"].lower()

            choices = (
                re.findall(r"'([^']*)'", column["Type"])
                if column_type.startswith("enum(")
                else []
            )

            if choices:
                kind = "select"
            elif column_type.startswith(("datetime", "timestamp")):
                kind = "datetime-local"
            elif column_type.startswith("date"):
                kind = "date"
            elif column_type.startswith("time"):
                kind = "time"
            elif column_type.startswith(("int", "tinyint", "decimal")):
                kind = "number"
            elif "text" in column_type:
                kind = "textarea"
            else:
                kind = "text"

            fields.append({
                "key": key,
                "kind": kind,
                "choices": choices,
                "required": (
                    column["Null"] == "NO"
                    and column["Default"] is None
                ),
                "default": column["Default"],
            })

        columns = list(dict.fromkeys(
            ["id"] + editable.split() + extra.split()
        ))

        return table, fields, columns

    @app.get("/api/console/lookups")
    @admin_only
    def console_lookups():
        return jsonify({
            "movie_id": fetch_all(
                "SELECT id, title AS label FROM movies"
            ),
            "cinema_id": fetch_all(
                "SELECT id, name AS label FROM cinemas"
            ),
            "room_id": fetch_all(
                """
                SELECT
                    r.id,
                    CONCAT(c.name, ' · ', r.name) AS label
                FROM rooms r
                JOIN cinemas c ON c.id = r.cinema_id
                """
            ),
            "user_id": fetch_all(
                "SELECT id, full_name AS label FROM users"
            ),
            "showtime_id": fetch_all(
                """
                SELECT
                    id,
                    CONCAT('Suất #', id, ' · ', start_time) AS label
                FROM showtimes
                """
            ),
        })

    @app.route(
        "/api/console/data/<name>",
        methods=["GET", "POST"],
    )
    @app.route(
        "/api/console/data/<name>/<int:record_id>",
        methods=["PUT", "DELETE"],
    )
    @admin_only
    def console_data(name, record_id=None):
        table, fields, columns = spec(name)

        if request.method == "GET":
            if name == "orders":
                expire_bookings()
            selected = ",".join(
                "`" + key + "`"
                for key in columns
            )

            if name == "cinemas":
                selected += """
                    , (
                        SELECT COUNT(*)
                        FROM rooms r
                        WHERE r.cinema_id = cinemas.id
                    ) AS room_count
                """

            if name == "rooms":
                selected += """
                    , (
                        SELECT COUNT(*)
                        FROM seats s
                        WHERE s.room_id = rooms.id
                    ) AS seat_count
                """

            rows = fetch_all(
                f"""
                SELECT {selected}
                FROM `{table}`
                ORDER BY id DESC
                """
            )

            return jsonify(clean({
                "fields": fields,
                "rows": rows,
                "create": name not in ["reviews", "orders"],
                "edit": name != "orders",
                "delete": name not in [
                    "users",
                    "reviews",
                    "orders",
                ],
            }))

        if (
            name == "orders"
            or (
                request.method == "POST"
                and name == "reviews"
            )
            or (
                request.method == "DELETE"
                and name in ["users", "reviews"]
            )
        ):
            abort(405)

        if record_id:
            existing = fetch_one(
                f"SELECT id FROM `{table}` WHERE id = %s",
                (record_id,),
            )

            if not existing:
                abort(
                    404,
                    description="Bản ghi không tồn tại.",
                )

        data = request.get_json(silent=True)
        values = {}

        if request.method != "DELETE":
            if not isinstance(data, dict):
                abort(400)

            for field in fields:
                key = field["key"]
                value = data.get(key, field["default"])

                if isinstance(value, str):
                    value = value.strip()

                if value in ("", None):
                    if field["required"]:
                        abort(
                            400,
                            description="Thiếu trường " + key,
                        )

                    value = None

                elif (
                    field["choices"]
                    and value not in field["choices"]
                ):
                    abort(
                        400,
                        description="Giá trị không hợp lệ: " + key,
                    )

                elif field["kind"] == "number":
                    try:
                        value = Decimal(str(value))

                        if not value.is_finite() or value < 0:
                            raise ValueError()

                        if (
                            key.endswith("_id")
                            or key == "duration_minutes"
                        ):
                            if value < 1 or value != int(value):
                                raise ValueError()

                    except (ValueError, InvalidOperation):
                        abort(
                            400,
                            description="Số không hợp lệ: " + key,
                        )

                elif field["kind"] in [
                    "date",
                    "datetime-local",
                    "time",
                ]:
                    converters = {
                        "date": date.fromisoformat,
                        "datetime-local": datetime.fromisoformat,
                        "time": time.fromisoformat,
                    }

                    try:
                        value = converters[field["kind"]](str(value))
                    except ValueError:
                        abort(
                            400,
                            description="Ngày/giờ không hợp lệ.",
                        )

                elif (
                    not isinstance(value, str)
                    or len(value) > 20000
                ):
                    abort(400)

                values[key] = value

            if (
                name == "reviews"
                and values["status"] == "Từ chối"
                and not values["reject_reason"]
            ):
                abort(
                    400,
                    description="Cần nhập lý do từ chối.",
                )

            if name == "showtimes":
                movie = fetch_one("SELECT duration_minutes FROM movies WHERE id=%s", (values['movie_id'],))
                if not movie:
                    abort(400, description='Phim không tồn tại.')
                values['end_time'] = values['start_time'] + timedelta(minutes=movie['duration_minutes'])
                if values["end_time"] <= values["start_time"]:
                    abort(
                        400,
                        description=(
                            "Giờ kết thúc phải sau giờ bắt đầu."
                        ),
                    )

                if record_id:
                    booked = fetch_one(
                        """
                        SELECT COUNT(*) AS n
                        FROM bookings
                        WHERE showtime_id = %s
                          AND status IN (
                              'Đã thanh toán',
                              'Chờ thanh toán'
                          )
                        """,
                        (record_id,),
                    )

                    if booked["n"]:
                        abort(
                            409,
                            description=(
                                "Suất đã có đơn; cần xử lý đơn "
                                "trước khi sửa."
                            ),
                        )

            if name == "promotions":
                if record_id:
                    old = fetch_one("SELECT * FROM promotions WHERE id=%s", (record_id,))
                    if old and old['used_count']>0 and any(values[k]!=old[k] for k in ('code','discount_type','discount_value','min_order_amount','target_audience','start_date','max_uses')):
                        abort(409, description='Mã đã có người dùng; chỉ được gia hạn hoặc ngừng.')
                if values["end_date"] <= values["start_date"]:
                    abort(
                        400,
                        description=(
                            "Ngày kết thúc phải sau ngày bắt đầu."
                        ),
                    )

                if (
                    values["discount_type"] == "Phần trăm"
                    and values["discount_value"] > 100
                ):
                    abort(
                        400,
                        description="Mức giảm không vượt 100%.",
                    )

            if name == "users":
                if not re.fullmatch(
                    r"[^\s@]+@[^\s@]+\.[^\s@]+",
                    values.get("email") or "",
                ):
                    abort(
                        400,
                        description="Email không hợp lệ.",
                    )

                removing_admin = (
                    values["role"] != "Admin"
                    or values["status"] != "Hoạt động"
                )

                if record_id and removing_admin:
                    if record_id == g.current_user["id"]:
                        abort(
                            400,
                            description=(
                                "Không thể tự khóa hoặc "
                                "hạ quyền của mình."
                            ),
                        )

                    old = fetch_one(
                        "SELECT role FROM users WHERE id = %s",
                        (record_id,),
                    )

                    count = fetch_one(
                        """
                        SELECT COUNT(*) AS n
                        FROM users
                        WHERE role = 'Admin'
                          AND status = 'Hoạt động'
                        """
                    )["n"]

                    if old["role"] == "Admin" and count <= 1:
                        abort(
                            400,
                            description=(
                                "Cần giữ ít nhất một Admin hoạt động."
                            ),
                        )

                if not record_id:
                    password = data.get("password")

                    if (
                        not isinstance(password, str)
                        or not 8 <= len(password) <= 256
                    ):
                        abort(
                            400,
                            description=(
                                "Mật khẩu phải có 8–256 ký tự."
                            ),
                        )

                    values["password_hash"] = generate_password_hash(
                        password,
                        method="pbkdf2:sha256:600000",
                    )

        connection = get_db()
        cursor = connection.cursor()

        try:
            if name == 'showtimes' and request.method != 'DELETE' and values['status']=='Mở bán':
                # 15 minutes cleanup buffer; serialize competing schedule writes for a room.
                cursor.execute('SELECT id FROM rooms WHERE id=%s FOR UPDATE',(values['room_id'],))
                if not cursor.fetchone():
                    abort(400, description='Phòng không tồn tại.')
                cursor.execute("""SELECT id FROM showtimes WHERE room_id=%s AND status='Mở bán' AND id<>%s
                    AND start_time<%s+INTERVAL 15 MINUTE AND end_time+INTERVAL 15 MINUTE>%s LIMIT 1 FOR UPDATE""",
                    (values['room_id'],record_id or 0,values['end_time'],values['start_time']))
                if cursor.fetchone():
                    abort(409, description='Trùng lịch phòng (gồm 15 phút dọn phòng).')
                day = 'Cuối tuần' if values['start_time'].weekday()>=5 else 'Thường'
                cursor.execute("""SELECT DISTINCT s.seat_type FROM seats s WHERE s.room_id=%s AND s.is_blocked=0 AND NOT EXISTS
                    (SELECT 1 FROM ticket_prices p WHERE p.seat_type=s.seat_type AND p.format=%s AND p.day_type IN (%s,'Thường')
                    AND DATE(p.effective_from)<=DATE(%s) AND TIME(%s) BETWEEN p.time_from AND p.time_to)""",
                    (values['room_id'],values['format'],day,values['start_time'],values['start_time']))
                if cursor.fetchall():
                    abort(409, description='Chưa cấu hình giá cho một hoặc nhiều loại ghế.')
            if request.method == "DELETE":
                cursor.execute(
                    f"DELETE FROM `{table}` WHERE id = %s",
                    (record_id,),
                )

            elif request.method == "POST":
                keys = ",".join(
                    "`" + key + "`"
                    for key in values
                )

                placeholders = ",".join(
                    ["%s"] * len(values)
                )

                cursor.execute(
                    f"""
                    INSERT INTO `{table}` ({keys})
                    VALUES ({placeholders})
                    """,
                    tuple(values.values()),
                )

                record_id = cursor.lastrowid

            else:
                setters = ",".join(
                    "`" + key + "` = %s"
                    for key in values
                )

                cursor.execute(
                    f"""
                    UPDATE `{table}`
                    SET {setters}
                    WHERE id = %s
                    """,
                    tuple(values.values()) + (record_id,),
                )

            if name=='promotions' and request.method!='DELETE' and data.get('notify_customers')=='on' and values['status']=='Hoạt động':
                cursor.execute("""INSERT INTO notifications(recipient_id,type,channel,content,status,sent_at)
                    SELECT id,'Khuyến mãi','push',%s,'Đã gửi',NOW() FROM users
                    WHERE role='Khách hàng' AND status='Hoạt động' AND notification_preference='push'""",
                    (f"Mã ưu đãi {values['code']} đang hoạt động.",))
            connection.commit()

        except Exception:
            connection.rollback()
            raise

        finally:
            cursor.close()

        return jsonify({
            "ok": True,
            "id": record_id,
        }), (201 if request.method == "POST" else 200)

    @app.get("/api/console/rooms/<int:room_id>/seats")
    @admin_only
    def console_seats(room_id):
        return jsonify({
            "seats": fetch_all(
                """
                SELECT
                    id,
                    row_label,
                    seat_number,
                    seat_type,
                    is_blocked
                FROM seats
                WHERE room_id = %s
                ORDER BY row_label, seat_number
                """,
                (room_id,),
            )
        })

    @app.put("/api/console/rooms/<int:room_id>/seats")
    @admin_only
    def console_save_seats(room_id):
        data = request.get_json(silent=True)

        seats = (
            data.get("seats")
            if isinstance(data, dict)
            else None
        )

        if (
            not isinstance(seats, list)
            or not 1 <= len(seats) <= 400
        ):
            abort(400)

        connection = get_db()
        cursor = connection.cursor(dictionary=True)

        try:
            for seat in seats:
                if (
                    not isinstance(seat, dict)
                    or type(seat.get("id")) is not int
                    or seat.get("seat_type") not in [
                        "Thường", "VIP", "Đôi"
                    ]
                    or type(seat.get("is_blocked")) is not int
                    or seat["is_blocked"] not in [0, 1]
                ):
                    abort(400)

                cursor.execute(
                    """
                    SELECT id
                    FROM seats
                    WHERE id = %s AND room_id = %s
                    FOR UPDATE
                    """,
                    (seat["id"], room_id),
                )

                if not cursor.fetchall():
                    abort(404)

                cursor.execute(
                    """
                    SELECT seat_id
                    FROM showtime_seats
                    WHERE seat_id = %s
                      AND (
                          status = 'Đã bán'
                          OR (
                              status = 'Đang giữ'
                              AND held_until > NOW()
                          )
                      )
                    FOR UPDATE
                    """,
                    (seat["id"],),
                )

                if cursor.fetchall():
                    abort(
                        409,
                        description=(
                            "Ghế đã bán/đang giữ, chưa thể sửa."
                        ),
                    )

                cursor.execute(
                    """
                    UPDATE seats
                    SET seat_type = %s, is_blocked = %s
                    WHERE id = %s
                    """,
                    (
                        seat["seat_type"],
                        seat["is_blocked"],
                        seat["id"],
                    ),
                )

            connection.commit()

        except Exception:
            connection.rollback()
            raise

        finally:
            cursor.close()

        return jsonify({"ok": True})

    @app.get("/api/console/orders/<int:record_id>")
    @admin_only
    def console_order(record_id):
        expire_bookings()
        row = fetch_one(
            """
            SELECT
                b.*,
                u.full_name,
                m.title,
                s.start_time,
                r.name AS room,
                c.name AS cinema
            FROM bookings b
            JOIN users u ON u.id = b.user_id
            JOIN showtimes s ON s.id = b.showtime_id
            JOIN movies m ON m.id = s.movie_id
            JOIN rooms r ON r.id = s.room_id
            JOIN cinemas c ON c.id = r.cinema_id
            WHERE b.id = %s
            """,
            (record_id,),
        )

        if not row:
            abort(404)

        row["tickets"] = fetch_all(
            """
            SELECT
                t.ticket_code,
                t.status,
                s.row_label,
                s.seat_number
            FROM tickets t
            JOIN seats s ON s.id = t.seat_id
            WHERE booking_id = %s
            """,
            (record_id,),
        )

        row["payments"] = fetch_all(
            """
            SELECT method, amount, status
            FROM payments
            WHERE booking_id = %s
            """,
            (record_id,),
        )

        row["refunds"] = fetch_all(
            """
            SELECT r.amount, r.status
            FROM refunds r
            JOIN payments p ON p.id = r.payment_id
            WHERE p.booking_id = %s
            """,
            (record_id,),
        )

        row["combos"] = fetch_all("""
            SELECT c.name,bc.quantity,bc.unit_price FROM booking_combos bc
            JOIN combos c ON c.id=bc.combo_id WHERE bc.booking_id=%s
        """,(record_id,))
        row["incidents"] = fetch_all("""
            SELECT type,description,action,status FROM incidents WHERE booking_id=%s ORDER BY id DESC
        """,(record_id,))
        return jsonify(clean(row))

    # =====================================
    # THỐNG KÊ (UC27 doanh thu, UC28 phim hot / sản phẩm bán chạy)
    # =====================================

    def report_filters(date_column):
        """Đọc và kiểm tra khoảng thời gian + rạp từ query string."""

        def parse_day(text):
            try:
                return datetime.strptime(text, "%Y-%m-%d").date()
            except ValueError:
                abort(400, description="Khoảng thời gian không hợp lệ")

        start_text = request.args.get("from", "").strip()
        end_text = request.args.get("to", "").strip()
        cinema_text = request.args.get("cinema", "").strip()

        start = parse_day(start_text) if start_text else None
        end = parse_day(end_text) if end_text else None

        if start and end and start > end:
            abort(400, description="Khoảng thời gian không hợp lệ")

        where = ""
        params = []

        if start:
            where += f" AND {date_column} >= %s"
            params.append(start)

        if end:
            where += f" AND {date_column} < %s"
            params.append(end + timedelta(days=1))

        if cinema_text:
            if not cinema_text.isdigit():
                abort(400, description="Rạp không hợp lệ.")

            where += " AND r.cinema_id = %s"
            params.append(int(cinema_text))

        return where, tuple(params)

    def bucket(column, group):
        if group == "month":
            return f"SUBSTRING(CAST(DATE({column}) AS CHAR), 1, 7)"

        if group == "week":
            return (
                f"CAST(DATE_SUB(DATE({column}), "
                f"INTERVAL WEEKDAY({column}) DAY) AS CHAR)"
            )

        return f"CAST(DATE({column}) AS CHAR)"

    def revenue_data():
        group = request.args.get("group", "day")

        if group not in ("day", "week", "month"):
            abort(400, description="Cách nhóm không hợp lệ.")

        paid_where, paid_params = report_filters("p.paid_at")
        refund_where, refund_params = report_filters("rf.refunded_at")

        paid_from = """
            FROM payments p
            JOIN bookings b ON b.id = p.booking_id
            JOIN showtimes s ON s.id = b.showtime_id
            JOIN rooms r ON r.id = s.room_id
            WHERE p.status = 'Thành công'
              AND p.paid_at IS NOT NULL
        """ + paid_where

        refund_from = """
            FROM refunds rf
            JOIN payments p ON p.id = rf.payment_id
            JOIN bookings b ON b.id = p.booking_id
            JOIN showtimes s ON s.id = b.showtime_id
            JOIN rooms r ON r.id = s.room_id
            WHERE rf.status = 'Đã hoàn tiền'
              AND rf.refunded_at IS NOT NULL
        """ + refund_where

        paid_rows = fetch_all(
            f"""
            SELECT {bucket("p.paid_at", group)} AS period,
                   SUM(p.amount) AS amount
            {paid_from}
            GROUP BY period
            """,
            paid_params,
        )

        refund_rows = fetch_all(
            f"""
            SELECT {bucket("rf.refunded_at", group)} AS period,
                   SUM(rf.amount) AS amount
            {refund_from}
            GROUP BY period
            """,
            refund_params,
        )

        series = {}

        for row in paid_rows:
            series.setdefault(
                row["period"], {"paid": 0, "refunded": 0}
            )["paid"] = int(row["amount"] or 0)

        for row in refund_rows:
            series.setdefault(
                row["period"], {"paid": 0, "refunded": 0}
            )["refunded"] = int(row["amount"] or 0)

        periods = [
            {
                "period": key,
                "paid": value["paid"],
                "refunded": value["refunded"],
                "net": value["paid"] - value["refunded"],
            }
            for key, value in sorted(series.items())
        ]

        by_cinema = {}

        for source, params, field, label in (
            (paid_from, paid_params, "paid", "p.amount"),
            (refund_from, refund_params, "refunded", "rf.amount"),
        ):
            for row in fetch_all(
                f"""
                SELECT c.id, c.name, SUM({label}) AS amount
                {source.replace("WHERE", "JOIN cinemas c ON c.id = r.cinema_id WHERE", 1)}
                GROUP BY c.id, c.name
                """,
                params,
            ):
                item = by_cinema.setdefault(
                    row["id"],
                    {
                        "cinema": row["name"],
                        "paid": 0,
                        "refunded": 0,
                    },
                )
                item[field] = int(row["amount"] or 0)

        cinemas = [
            {**item, "net": item["paid"] - item["refunded"]}
            for item in by_cinema.values()
        ]

        paid = sum(item["paid"] for item in periods)
        refunded = sum(item["refunded"] for item in periods)

        return {
            "group": group,
            "paid": paid,
            "refunded": refunded,
            "net": paid - refunded,
            "periods": periods,
            "cinemas": cinemas,
        }

    def hot_data():
        criteria = request.args.get("criteria", "tickets")

        if criteria not in ("tickets", "revenue"):
            abort(400, description="Tiêu chí không hợp lệ.")

        where, params = report_filters("b.created_at")
        order = "revenue" if criteria == "revenue" else "quantity"

        movies = fetch_all(
            f"""
            SELECT m.title,
                   COUNT(t.id) AS quantity,
                   COALESCE(SUM(t.price), 0) AS revenue
            FROM tickets t
            JOIN bookings b ON b.id = t.booking_id
            JOIN showtimes s ON s.id = t.showtime_id
            JOIN rooms r ON r.id = s.room_id
            JOIN movies m ON m.id = s.movie_id
            WHERE b.status = 'Đã thanh toán'
              AND t.status IN ('Chưa sử dụng', 'Đã sử dụng')
            {where}
            GROUP BY m.id, m.title
            ORDER BY {order} DESC, quantity DESC
            LIMIT 10
            """,
            params,
        )

        combos = fetch_all(
            f"""
            SELECT c.name AS title,
                   SUM(bc.quantity) AS quantity,
                   COALESCE(SUM(bc.quantity * bc.unit_price), 0)
                       AS revenue
            FROM booking_combos bc
            JOIN bookings b ON b.id = bc.booking_id
            JOIN showtimes s ON s.id = b.showtime_id
            JOIN rooms r ON r.id = s.room_id
            JOIN combos c ON c.id = bc.combo_id
            WHERE b.status = 'Đã thanh toán'
            {where}
            GROUP BY c.id, c.name
            ORDER BY {order} DESC, quantity DESC
            LIMIT 10
            """,
            params,
        )

        def clean_rows(rows):
            return [
                {
                    "title": row["title"],
                    "quantity": int(row["quantity"] or 0),
                    "revenue": int(row["revenue"] or 0),
                }
                for row in rows
            ]

        return {
            "criteria": criteria,
            "movies": clean_rows(movies),
            "combos": clean_rows(combos),
        }

    @app.get("/api/console/revenue")
    @admin_only
    def console_revenue():
        return jsonify(revenue_data())

    @app.get("/api/console/hot")
    @admin_only
    def console_hot():
        return jsonify(hot_data())

    def report_sections(kind):
        """Chuyển dữ liệu thống kê thành các bảng để xuất tệp."""

        money = lambda n: f"{n:,}".replace(",", ".") + " đ"
        group_names = {
            "day": "Ngày",
            "week": "Tuần bắt đầu",
            "month": "Tháng",
        }

        if kind == "revenue":
            data = revenue_data()

            if not data["periods"]:
                abort(404, description="Không có dữ liệu trong khoảng thời gian này")

            return "Báo cáo doanh thu", [
                (
                    "Tổng hợp",
                    ["Chỉ tiêu", "Giá trị"],
                    [
                        ["Đã thanh toán", money(data["paid"])],
                        ["Hoàn tiền", money(data["refunded"])],
                        ["Doanh thu thực", money(data["net"])],
                    ],
                ),
                (
                    "Theo " + group_names[data["group"]].lower(),
                    [group_names[data["group"]], "Đã thanh toán",
                     "Hoàn tiền", "Doanh thu thực"],
                    [
                        [p["period"], money(p["paid"]),
                         money(p["refunded"]), money(p["net"])]
                        for p in data["periods"]
                    ],
                ),
                (
                    "Theo rạp",
                    ["Rạp", "Đã thanh toán", "Hoàn tiền",
                     "Doanh thu thực"],
                    [
                        [c["cinema"], money(c["paid"]),
                         money(c["refunded"]), money(c["net"])]
                        for c in data["cinemas"]
                    ],
                ),
            ]

        data = hot_data()

        if not data["movies"] and not data["combos"]:
            abort(404, description="Không có dữ liệu trong khoảng thời gian này")

        return "Báo cáo phim hot và sản phẩm bán chạy", [
            (
                "Phim bán chạy",
                ["Hạng", "Phim", "Số vé", "Doanh thu"],
                [
                    [i + 1, m["title"], m["quantity"],
                     money(m["revenue"])]
                    for i, m in enumerate(data["movies"])
                ],
            ),
            (
                "Combo bán chạy",
                ["Hạng", "Combo", "Số lượng", "Doanh thu"],
                [
                    [i + 1, c["title"], c["quantity"],
                     money(c["revenue"])]
                    for i, c in enumerate(data["combos"])
                ],
            ),
        ]

    @app.get("/api/console/export/<kind>")
    @admin_only
    def console_export(kind):
        if kind not in ("revenue", "hot"):
            abort(404)

        file_format = request.args.get("format", "xlsx")

        if file_format != "xlsx":
            abort(400, description="Định dạng không hợp lệ.")

        # Lỗi kiểm tra (400/404) được trả nguyên văn.
        title, sections = report_sections(kind)

        try:
            buffer = io.BytesIO()

            from openpyxl import Workbook
            from openpyxl.styles import Font

            workbook = Workbook()
            workbook.remove(workbook.active)

            for name, headers, rows in sections:
                sheet = workbook.create_sheet(name[:31])
                sheet.append(headers)

                for cell in sheet[1]:
                    cell.font = Font(bold=True)

                for row in rows:
                    sheet.append(row)

                for column in sheet.columns:
                    sheet.column_dimensions[
                        column[0].column_letter
                    ].width = min(
                        45,
                        max(len(str(c.value or "")) for c in column) + 3,
                    )

            workbook.save(buffer)
            mimetype = (
                "application/vnd.openxmlformats-officedocument"
                ".spreadsheetml.sheet"
            )

        except Exception:
            app.logger.exception("Xuất báo cáo thất bại")
            abort(500, description="Xuất báo cáo thất bại, vui lòng thử lại")

        buffer.seek(0)

        return send_file(
            buffer,
            mimetype=mimetype,
            as_attachment=True,
            download_name=f"bao-cao-{kind}.{file_format}",
        )

    @app.errorhandler(HTTPException)
    def console_http_error(error):
        if request.path.startswith("/api/"):
            return jsonify({
                "message": error.description
            }), error.code

        return error

    @app.errorhandler(mysql.connector.Error)
    def console_db_error(error):
        if error.errno == 1062:
            return jsonify({
                "message": (
                    "Email, số điện thoại hoặc mã đã tồn tại."
                )
            }), 409

        if error.errno in (1451, 1452):
            return jsonify({
                "message": (
                    "Bản ghi đang được sử dụng hoặc "
                    "mã liên kết không tồn tại."
                )
            }), 409

        if error.errno in (1406, 1264, 1292, 3819):
            return jsonify({
                "message": (
                    "Giá trị vượt giới hạn hoặc sai định dạng."
                )
            }), 400

        app.logger.error(
            "MySQL %s: %s",
            error.errno,
            error.msg,
        )

        return jsonify({
            "message": "Lỗi MySQL. Kiểm tra Terminal Flask."
        }), 503