from functools import wraps
from datetime import datetime, timedelta

from flask import g, request, jsonify, abort
from admin_console import clean


def register_staff(app, get_db, fetch_all, fetch_one, login_required, expire_bookings, send_ticket):
    def staff_only(view):
        @wraps(view)
        @login_required
        def checked(*args, **kwargs):
            if g.current_user["role"] not in ("Admin", "Nhân viên"):
                abort(
                    403,
                    description="Chỉ nhân viên hoặc Admin được truy cập."
                )

            return view(*args, **kwargs)

        return checked

    def find_ticket(code, lock=False):
        return fetch_one(
            """
            SELECT
                t.id,
                t.ticket_code,
                t.status,
                t.scanned_at,
                b.status AS booking_status,
                b.booking_code,
                m.title,
                sh.start_time,
                sh.end_time,
                sh.status AS showtime_status,
                r.name AS room,
                c.name AS cinema,
                s.row_label,
                s.seat_number
            FROM tickets t
            JOIN bookings b ON b.id = t.booking_id
            JOIN showtimes sh ON sh.id = t.showtime_id
            JOIN movies m ON m.id = sh.movie_id
            JOIN rooms r ON r.id = sh.room_id
            JOIN cinemas c ON c.id = r.cinema_id
            JOIN seats s ON s.id = t.seat_id
            WHERE t.ticket_code = %s OR t.qr_code = %s
            LIMIT 1
            """ + (" FOR UPDATE" if lock else ""),
            (code, code)
        )

    def invalid_reason(ticket):
        if ticket["status"] != "Chưa sử dụng":
            return "Vé " + ticket["status"].lower()

        if ticket["booking_status"] != "Đã thanh toán":
            return "Đơn chưa thanh toán hoặc đã hủy."

        if ticket["showtime_status"] != "Mở bán":
            return "Suất chiếu đã hủy."

        now = datetime.now()

        start = datetime.fromisoformat(str(ticket["start_time"]))
        end = datetime.fromisoformat(str(ticket["end_time"]))

        if now > end:
            return "Suất chiếu đã kết thúc."

        if now < start - timedelta(minutes=60):
            return "Chưa đến giờ soát vé (trước suất tối đa 60 phút)."

        return ""

    @app.get("/api/staff/options")
    @staff_only
    def staff_options():
        rooms = fetch_all(
            """
            SELECT r.id, r.name, c.name AS cinema
            FROM rooms r
            JOIN cinemas c ON c.id = r.cinema_id
            ORDER BY r.id
            """
        )

        shows = fetch_all(
            """
            SELECT sh.id, sh.room_id, sh.start_time, m.title
            FROM showtimes sh
            JOIN movies m ON m.id = sh.movie_id
            WHERE sh.status = 'Mở bán'
            ORDER BY sh.start_time DESC
            """
        )

        return jsonify(clean({
            "rooms": rooms,
            "shows": shows
        }))

    @app.get("/api/staff/seats/<int:show_id>")
    @staff_only
    def staff_seats(show_id):
        show = fetch_one(
            "SELECT id, room_id FROM showtimes WHERE id = %s",
            (show_id,)
        )

        if not show:
            abort(404, description="Không có suất chiếu.")

        seats = fetch_all(
            """
            SELECT
                s.id,
                s.row_label,
                s.seat_number,
                s.seat_type,
                s.is_blocked,
                ss.status AS hold_status,
                ss.held_until,
                b.booking_code,
                t.status AS ticket_status,
                t.scanned_at
            FROM seats s
            LEFT JOIN showtime_seats ss
                ON ss.seat_id = s.id
                AND ss.showtime_id = %s
            LEFT JOIN bookings b ON b.id = ss.booking_id
            LEFT JOIN tickets t ON t.id = (
                SELECT MAX(t2.id)
                FROM tickets t2
                JOIN bookings b2 ON b2.id = t2.booking_id
                WHERE t2.seat_id = s.id
                  AND t2.showtime_id = %s
                  AND t2.status IN ('Chưa sử dụng', 'Đã sử dụng')
                  AND b2.status = 'Đã thanh toán'
            )
            WHERE s.room_id = %s
            ORDER BY s.row_label, s.seat_number
            """,
            (show_id, show_id, show["room_id"])
        )

        for seat in seats:
            state = "empty"

            if seat["ticket_status"] == "Đã sử dụng":
                state = "checked"

            elif (
                seat["ticket_status"] == "Chưa sử dụng"
                or seat["hold_status"] == "Đã bán"
            ):
                state = "sold"

            elif seat["is_blocked"]:
                state = "locked"

            elif (
                seat["hold_status"] == "Đang giữ"
                and seat["held_until"]
                and datetime.fromisoformat(
                    str(seat["held_until"])
                ) > datetime.now()
            ):
                state = "held"

            seat["state"] = state

            if state not in ("sold", "checked", "held"):
                seat["booking_code"] = None

            if state in ("sold", "checked"):
                owner = fetch_one(
                    """
                    SELECT b.booking_code
                    FROM tickets t
                    JOIN bookings b ON b.id = t.booking_id
                    WHERE t.seat_id = %s
                      AND t.showtime_id = %s
                      AND t.status IN ('Chưa sử dụng', 'Đã sử dụng')
                      AND b.status = 'Đã thanh toán'
                    ORDER BY t.id DESC
                    LIMIT 1
                    """,
                    (seat["id"], show_id)
                )

                if owner:
                    seat["booking_code"] = owner["booking_code"]

        return jsonify(clean({"seats": seats}))

    @app.get("/api/staff/ticket")
    @staff_only
    def staff_ticket():
        code = request.args.get("code", "").strip()

        if not code or len(code) > 255:
            abort(400, description="Nhập mã vé hợp lệ.")

        ticket = find_ticket(code)

        if not ticket:
            abort(404, description="Không tìm thấy vé.")

        reason = invalid_reason(ticket)

        return jsonify(clean({
            "ticket": ticket,
            "valid": not reason,
            "reason": reason
        }))

    @app.post("/api/staff/checkin")
    @staff_only
    def staff_checkin():
        data = request.get_json(silent=True) or {}
        code = str(data.get("code", "")).strip()

        if not code or len(code) > 255:
            abort(400, description="Thiếu mã vé.")

        ticket = find_ticket(code)

        if not ticket:
            abort(404, description="Không tìm thấy vé.")

        db = get_db()
        cursor = db.cursor()

        try:
            fetch_one(
                """
                SELECT id FROM showtimes
                WHERE id = (
                    SELECT showtime_id FROM tickets WHERE id = %s
                )
                FOR UPDATE
                """,
                (ticket["id"],)
            )

            fetch_one(
                """
                SELECT id FROM bookings
                WHERE id = (
                    SELECT booking_id FROM tickets WHERE id = %s
                )
                FOR UPDATE
                """,
                (ticket["id"],)
            )

            fetch_one(
                "SELECT id FROM tickets WHERE id = %s FOR UPDATE",
                (ticket["id"],)
            )

            ticket = find_ticket(code, lock=True)
            reason = invalid_reason(ticket)

            if reason:
                abort(409, description=reason)

            cursor.execute(
                """
                UPDATE tickets
                SET status = 'Đã sử dụng',
                    scanned_by = %s,
                    scanned_at = NOW()
                WHERE id = %s AND status = 'Chưa sử dụng'
                """,
                (g.current_user["id"], ticket["id"])
            )

            db.commit()

        except Exception:
            db.rollback()
            raise

        finally:
            cursor.close()

        return jsonify(message="Đã xác nhận cho vào.")

    @app.get("/api/staff/orders")
    @staff_only
    def staff_orders():
        query = request.args.get("q", "").strip()

        if not query or len(query) > 255:
            abort(400, description="Nhập mã đơn, SĐT hoặc email.")

        orders = fetch_all(
            """
            SELECT
                b.id,
                b.booking_code,
                b.status,
                b.total_amount,
                u.full_name,
                u.email,
                u.phone,
                m.title,
                sh.start_time,
                r.name AS room
            FROM bookings b
            JOIN users u ON u.id = b.user_id
            JOIN showtimes sh ON sh.id = b.showtime_id
            JOIN movies m ON m.id = sh.movie_id
            JOIN rooms r ON r.id = sh.room_id
            WHERE b.booking_code = %s OR u.phone = %s OR u.email = %s
            ORDER BY b.id DESC
            LIMIT 30
            """,
            (query, query, query)
        )

        for order in orders:
            order["tickets"] = fetch_all(
                """
                SELECT
                    t.ticket_code,
                    t.status,
                    s.row_label,
                    s.seat_number
                FROM tickets t
                JOIN seats s ON s.id = t.seat_id
                WHERE t.booking_id = %s
                """,
                (order["id"],)
            )

            order["payments"] = fetch_all(
                """
                SELECT method, amount, status
                FROM payments
                WHERE booking_id = %s
                """,
                (order["id"],)
            )

            order["incidents"] = fetch_all(
                """
                SELECT
                    id, type, action, status,
                    escalated_to_admin, created_at
                FROM incidents
                WHERE booking_id = %s
                ORDER BY id DESC
                """,
                (order["id"],)
            )

        return jsonify(clean({"orders": orders}))

    @app.post("/api/staff/incidents")
    @staff_only
    def staff_incident():
        data = request.get_json(silent=True) or {}

        actions = (
            "Gửi lại vé điện tử",
            "Đổi ghế tương đương",
            "Hoàn tiền",
            "Chuyển Admin"
        )

        kind = str(data.get("type", "")).strip()
        description = str(data.get("description", "")).strip()
        action = data.get("action")

        try:
            booking_id = int(data.get("booking_id", 0))
        except (ValueError, TypeError):
            abort(400, description="Mã đơn không hợp lệ.")

        if (
            action not in actions
            or not kind
            or len(kind) > 50
            or not description
            or len(description) > 5000
        ):
            abort(
                400,
                description=(
                    "Chọn loại sự cố và nhập mô tả "
                    "(tối đa 5000 ký tự)."
                )
            )

        expire_bookings()
        db = get_db()
        with db.cursor(dictionary=True) as cursor:
            try:
                cursor.execute("SELECT showtime_id FROM bookings WHERE id=%s", (booking_id,))
                prior = cursor.fetchone()
                if not prior:
                    abort(404, description="Không tìm thấy đơn.")
                sid = prior["showtime_id"]
                cursor.execute("""
                    SELECT room_id,status,start_time>NOW() AS future FROM showtimes WHERE id=%s FOR UPDATE
                """,(sid,))
                show = cursor.fetchone()
                cursor.execute("SELECT status,user_id,booking_code FROM bookings WHERE id=%s FOR UPDATE",
                               (booking_id,))
                booking = cursor.fetchone()
                if not booking:
                    abort(404, description="Không tìm thấy đơn.")

                handled = action in ("Gửi lại vé điện tử","Đổi ghế tương đương")
                if handled and booking["status"]!="Đã thanh toán":
                    abort(409, description="Chỉ đơn đã thanh toán mới có vé điện tử.")
                if action=="Đổi ghế tương đương":
                    code, target = data.get("ticketCode"),data.get("targetSeat")
                    if (not isinstance(code,str) or not 1<=len(code.strip())<=30 or
                            not isinstance(target,str) or not 1<=len(target.strip())<=10):
                        abort(400, description="Nhập mã vé và ghế mới.")
                    if not show["future"] or show["status"]!="Mở bán":
                        abort(409, description="Suất chiếu không còn cho phép đổi ghế.")
                    cursor.execute("""
                        SELECT t.id,t.seat_id,s.seat_type FROM tickets t JOIN seats s ON s.id=t.seat_id
                        WHERE t.booking_id=%s AND t.ticket_code=%s AND t.status='Chưa sử dụng' FOR UPDATE
                    """,(booking_id,code.strip()))
                    ticket = cursor.fetchone()
                    if not ticket:
                        abort(409, description="Vé không thuộc đơn hoặc đã được sử dụng.")
                    cursor.execute("""
                        SELECT s.id,ss.status,ss.held_until>NOW() AS active
                        FROM seats s LEFT JOIN showtime_seats ss ON ss.seat_id=s.id AND ss.showtime_id=%s
                        WHERE s.room_id=%s AND CONCAT(s.row_label,s.seat_number)=%s
                          AND s.seat_type=%s AND s.is_blocked=0 LIMIT 1 FOR UPDATE
                    """,(sid,show["room_id"],target.strip().upper(),ticket["seat_type"]))
                    new = cursor.fetchone()
                    if (not new or new["id"]==ticket["seat_id"] or new["status"]=="Đã bán" or
                            (new["status"]=="Đang giữ" and new["active"]!=0)):
                        abort(409, description="Ghế mới phải trống và cùng loại.")
                    cursor.execute("""
                        SELECT t.id FROM tickets t JOIN bookings b ON b.id=t.booking_id
                        WHERE t.showtime_id=%s AND t.seat_id=%s AND b.status='Đã thanh toán'
                          AND t.status IN ('Chưa sử dụng','Đã sử dụng') LIMIT 1 FOR UPDATE
                    """,(sid,new["id"]))
                    if cursor.fetchone():
                        abort(409, description="Ghế mới đã có vé.")
                    cursor.execute("""
                        UPDATE showtime_seats SET status='Trống',booking_id=NULL,held_until=NULL
                        WHERE showtime_id=%s AND seat_id=%s AND booking_id=%s
                    """,(sid,ticket["seat_id"],booking_id))
                    cursor.execute("""
                        INSERT INTO showtime_seats (showtime_id,seat_id,status,booking_id)
                        VALUES (%s,%s,'Đã bán',%s)
                        ON DUPLICATE KEY UPDATE status='Đã bán',booking_id=%s,held_until=NULL
                    """,(sid,new["id"],booking_id,booking_id))
                    cursor.execute("UPDATE tickets SET seat_id=%s WHERE id=%s",(new["id"],ticket["id"]))

                if handled:
                    cursor.execute("""
                        INSERT INTO notifications (recipient_id,type,channel,content,status,sent_at)
                        VALUES (%s,%s,'push',%s,'Đã gửi',NOW())
                    """,(booking["user_id"],action,
                         f"Xem vé của đơn {booking['booking_code']} trong lịch sử đặt vé."))
                cursor.execute("""
                    INSERT INTO incidents (booking_id,type,description,action,status,escalated_to_admin,updated_at)
                    VALUES (%s,%s,%s,%s,%s,%s,IF(%s,NOW(),NULL))
                """,(booking_id,kind,description,action,
                     "Đã xử lý" if handled else "Chờ xử lý",not handled,handled))
                db.commit()
            except Exception:
                db.rollback()
                raise

        message = "Đã chuyển yêu cầu cho quản trị viên."
        if action=="Gửi lại vé điện tử":
            mailed = send_ticket(booking_id)
            message = "Đã gửi thông báo vào tài khoản khách."
            if mailed:
                message += " Đã gửi email vé."
            elif mailed is False:
                message += " Gửi email chưa thành công."
        elif handled:
            message = "Đã đổi ghế và thông báo cho khách."
        return jsonify(message=message),201
