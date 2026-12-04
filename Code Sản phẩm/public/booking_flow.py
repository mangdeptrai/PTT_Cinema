"""Persist customer orders and coordinate all writes affecting a showtime."""

from datetime import timedelta
from decimal import ROUND_HALF_UP
from hashlib import sha256
from io import BytesIO
from secrets import token_hex
import os

import qrcode
from flask import abort, g, jsonify, request, send_file

PENDING = "Chờ thanh toán"
PAID = "Đã thanh toán"
CANCELLED = "Đã hủy"
METHODS = {"QR", "Ví điện tử", "Thẻ ngân hàng"}


def register_booking_flow(app, get_db, fetch_all, fetch_one, login_required, send_ticket):
    def body():
        value = request.get_json(silent=True)
        if not isinstance(value, dict):
            abort(400, description="Dữ liệu không hợp lệ.")
        return value

    def customer():
        if g.current_user["role"] != "Khách hàng":
            abort(403, description="Chức năng dành cho khách hàng.")
        return g.current_user["id"]

    def query(cursor, sql, args=()):
        cursor.execute(sql, args)
        return cursor.fetchall()

    def first(cursor, sql, args=()):
        return next(iter(query(cursor, sql, args)), None)

    def free(cursor, booking, status, reason):
        bid = booking["id"]
        cursor.execute("UPDATE bookings SET status=%s,cancel_reason=%s WHERE id=%s", (status, reason, bid))
        cursor.execute("""
            UPDATE showtime_seats SET status='Trống',held_until=NULL,booking_id=NULL WHERE booking_id=%s
        """, (bid,))
        cursor.execute("UPDATE tickets SET status='Đã hủy' WHERE booking_id=%s AND status='Chưa sử dụng'", (bid,))
        cursor.execute("UPDATE payments SET status='Thất bại' WHERE booking_id=%s AND status='Đang xử lý'", (bid,))
        if booking["status"] == PENDING and booking["promotion_id"]:
            pid = booking["promotion_id"]
            first(cursor, "SELECT id FROM promotions WHERE id=%s FOR UPDATE", (pid,))
            cursor.execute("DELETE FROM promotion_usages WHERE booking_id=%s AND promotion_id=%s", (bid, pid))
            if cursor.rowcount:
                cursor.execute("UPDATE promotions SET used_count=GREATEST(used_count-1,0) WHERE id=%s", (pid,))

    def lock_showtime(cursor, showtime_id):
        return first(cursor, """
            SELECT s.*, NOW() AS db_now, c.status AS cinema_status, m.status AS movie_status
            FROM showtimes s JOIN rooms r ON r.id=s.room_id
            JOIN cinemas c ON c.id=r.cinema_id JOIN movies m ON m.id=s.movie_id
            WHERE s.id=%s FOR UPDATE OF s
        """, (showtime_id,))

    def expire_locked(cursor, showtime_id):
        rows = query(cursor, """
            SELECT id,status,promotion_id FROM bookings
            WHERE showtime_id=%s AND status='Chờ thanh toán' AND hold_until<=NOW()
            ORDER BY promotion_id,id FOR UPDATE
        """, (showtime_id,))
        for booking in rows:
            free(cursor, booking, "Hết hạn", "Đã quá thời hạn thanh toán.")

    def expire_due():
        db = get_db()
        with db.cursor(dictionary=True) as cursor:
            due = query(cursor, """
                SELECT DISTINCT showtime_id FROM bookings
                WHERE status='Chờ thanh toán' AND hold_until<=NOW() ORDER BY showtime_id
            """)
            db.commit()
            for item in due:
                sid = item["showtime_id"]
                try:
                    if lock_showtime(cursor, sid):
                        expire_locked(cursor, sid)
                    db.commit()
                except Exception:
                    db.rollback()
                    raise

    def orders(user_id, code=None):
        sql = """
            SELECT b.*, s.start_time,s.format,m.id AS movie_id,m.title,r.name AS room,c.name AS cinema,
                   u.full_name,u.email, s.start_time>NOW() AS future,
                   s.start_time>=NOW()+INTERVAL 2 HOUR AS cancel_window,
                   s.end_time<=NOW() AS ended, GREATEST(0,TIMESTAMPDIFF(SECOND,NOW(),b.hold_until)) AS hold_seconds,
                   EXISTS(SELECT 1 FROM reviews v WHERE v.user_id=b.user_id AND v.movie_id=m.id) AS reviewed,
                   (SELECT p.amount FROM payments p WHERE p.booking_id=b.id AND p.status='Thành công'
                    ORDER BY p.id LIMIT 1) AS paid_amount,
                   (SELECT f.status FROM refunds f JOIN payments p ON p.id=f.payment_id
                    WHERE p.booking_id=b.id ORDER BY f.id DESC LIMIT 1) AS refund_status
            FROM bookings b JOIN showtimes s ON s.id=b.showtime_id JOIN movies m ON m.id=s.movie_id
            JOIN rooms r ON r.id=s.room_id JOIN cinemas c ON c.id=r.cinema_id JOIN users u ON u.id=b.user_id
            WHERE b.user_id=%s
        """
        args = (user_id,)
        if code is not None:
            sql += " AND b.booking_code=%s"
            args += (code,)
        results = []
        for row in fetch_all(sql + " ORDER BY b.id DESC", args):
            tickets = fetch_all("""
                SELECT CONCAT(s.row_label,s.seat_number) AS seat,t.ticket_code AS code,t.status
                FROM tickets t JOIN seats s ON s.id=t.seat_id WHERE t.booking_id=%s
                ORDER BY s.row_label,s.seat_number
            """, (row["id"],))
            status = row["status"]
            results.append({
                "id": row["booking_code"], "showtimeId": row["showtime_id"], "status": status,
                "movieId": row["movie_id"], "movieTitle": row["title"], "cinema": row["cinema"],
                "room": row["room"], "format": row["format"], "total": int(row["total_amount"]),
                "date": row["start_time"].strftime("%Y-%m-%d"), "time": row["start_time"].strftime("%H:%M"),
                "holdUntil": row["hold_until"].strftime("%d/%m/%Y %H:%M"),
                "seats": [t["seat"] for t in tickets], "tickets": tickets if status == PAID else [],
                "customer": {"name": row["full_name"], "email": row["email"]},
                "canCancel": bool(row["future"] and (status == PENDING or
                    (status == PAID and row["cancel_window"] and
                     all(t["status"] != "Đã sử dụng" for t in tickets)))),
                "canReview": bool(row["ended"] and status == PAID and not row["reviewed"]),
                "refundStatus": row["refund_status"], "paidAmount": int(row["paid_amount"] or 0),
                "demoPayment": os.getenv("DEMO_PAYMENTS") == "1" and status == PENDING,
                "holdSeconds": int(row["hold_seconds"]), "createdDate": row['created_at'].date().isoformat(),
                "combos": [{"name":c['name'],"quantity":c['quantity'],"price":int(c['unit_price'])} for c in fetch_all("SELECT c.name,bc.quantity,bc.unit_price FROM booking_combos bc JOIN combos c ON c.id=bc.combo_id WHERE bc.booking_id=%s",(row['id'],))],
                "payments": [{"method":v['method'],"status":v['status'],"amount":int(v['amount']),"simulated":(v['txn_ref'] or '').startswith('DEMO-')} for v in fetch_all("SELECT method,status,amount,txn_ref FROM payments WHERE booking_id=%s ORDER BY id DESC",(row['id'],))],
            })
        return results

    @app.get("/api/bookings")
    @login_required
    def history():
        uid = customer()
        expire_due()
        return jsonify(orders=orders(uid))

    @app.post("/api/bookings")
    @login_required
    def create():
        uid = customer()
        data = body()
        sid, seats = data.get("showtimeId"), data.get("seatIds")
        method, quoted = data.get("method"), data.get("total")
        key, promo_code = data.get("requestId"), data.get("coupon", "")
        combos = data.get("combos", [])
        if (type(sid) is not int or not 1<=sid<=2147483647 or not isinstance(seats,list) or
                not 1<=len(seats)<=8 or any(type(s) is not int or not 1<=s<=2147483647 for s in seats)
                or len(seats)!=len(set(seats)) or not isinstance(combos,list) or len(combos)>50
                or not isinstance(method,str) or method not in METHODS or type(quoted) is not int
                or not isinstance(promo_code,str) or len(promo_code)>30 or not isinstance(key,str)
                or len(key)!=32 or any(char not in "0123456789abcdef" for char in key)):
            abort(400, description="Thông tin đặt vé không hợp lệ.")
        quantities = {}
        for combo in combos:
            if not isinstance(combo, dict):
                abort(400, description="Combo không hợp lệ.")
            cid, amount = combo.get("id"), combo.get("quantity")
            if (type(cid) is not int or not 1<=cid<=2147483647 or cid in quantities or
                    type(amount) is not int or not 1<=amount<=10):
                abort(400, description="Combo không hợp lệ.")
            quantities[cid] = amount
        code = "PTT" + sha256(f"{uid}:{key}".encode()).hexdigest()[:17].upper()

        expire_due()
        db = get_db()
        with db.cursor(dictionary=True) as cursor:
            try:
                show = lock_showtime(cursor, sid)
                existing = first(cursor, "SELECT showtime_id FROM bookings WHERE booking_code=%s AND user_id=%s",
                                 (code, uid))
                if existing:
                    if existing["showtime_id"] != sid:
                        abort(409, description="Mã yêu cầu đã được sử dụng.")
                    db.commit()
                    return jsonify(order=orders(uid,code)[0])
                if (not show or show["status"]!="Mở bán" or show["start_time"]<=show["db_now"]
                        or show["cinema_status"]!="Hoạt động" or show["movie_status"]=="Ngừng chiếu"):
                    abort(409, description="Suất chiếu không còn mở bán.")
                expire_locked(cursor, sid)
                start = show["start_time"]
                day_type = "Cuối tuần" if start.weekday() >= 5 else "Thường"
                prices = {}
                for seat_id in sorted(seats):
                    seat = first(cursor, """
                        SELECT st.seat_type,st.is_blocked,ss.status,ss.held_until
                        FROM seats st LEFT JOIN showtime_seats ss ON ss.seat_id=st.id AND ss.showtime_id=%s
                        WHERE st.id=%s AND st.room_id=%s FOR UPDATE
                    """, (sid,seat_id,show["room_id"]))
                    sold = first(cursor, """
                        SELECT t.id FROM tickets t JOIN bookings b ON b.id=t.booking_id
                        WHERE t.showtime_id=%s AND t.seat_id=%s AND b.status='Đã thanh toán'
                          AND t.status IN ('Chưa sử dụng','Đã sử dụng') LIMIT 1 FOR UPDATE
                    """, (sid,seat_id))
                    if (not seat or sold or seat["is_blocked"] or seat["status"]=="Đã bán" or
                            (seat["status"]=="Đang giữ" and
                             (not seat["held_until"] or seat["held_until"]>show["db_now"]))):
                        abort(409, description="Ghế không còn trống. Vui lòng chọn lại.")
                    price = first(cursor, """
                        SELECT price FROM ticket_prices WHERE seat_type=%s AND format=%s
                        AND day_type IN (%s,'Thường') AND DATE(effective_from)<=DATE(%s)
                        AND TIME(%s) BETWEEN time_from AND time_to
                        ORDER BY (day_type=%s) DESC,effective_from DESC,id LIMIT 1
                    """, (seat["seat_type"],show["format"],day_type,start,start,day_type))
                    if not price:
                        abort(409, description="Ghế chưa có bảng giá cho suất chiếu này.")
                    prices[seat_id] = int(price["price"])

                combo_prices = {}
                for cid in sorted(quantities):
                    combo = first(cursor, "SELECT price FROM combos WHERE id=%s AND status='Đang bán' FOR UPDATE",
                                  (cid,))
                    if not combo:
                        abort(409, description="Combo đã ngừng bán.")
                    combo_prices[cid] = int(combo["price"])
                subtotal = sum(prices.values()) + sum(combo_prices[c]*quantities[c] for c in quantities)
                discount, promo_id = 0, None
                if promo_code.strip():
                    promo = first(cursor, """
                        SELECT * FROM promotions WHERE code=%s AND status='Hoạt động'
                        AND NOW() BETWEEN start_date AND end_date
                        AND (max_uses IS NULL OR used_count<max_uses) FOR UPDATE
                    """, (promo_code.strip(),))
                    if not promo or subtotal < promo["min_order_amount"]:
                        abort(409, description="Mã giảm giá không áp dụng được.")
                    promo_id = promo["id"]
                    value = promo["discount_value"]
                    if promo["discount_type"]=="Phần trăm":
                        value = subtotal*value/100
                    discount = min(subtotal, int(value.to_integral_value(rounding=ROUND_HALF_UP)))
                total = subtotal + 6000 - discount
                if total != quoted:
                    abort(409, description=f"Giá hiện tại là {total:,} ₫. Tải lại trang để kiểm tra.")
                until = min(start,show["db_now"]+timedelta(minutes=10))
                cursor.execute("""
                    INSERT INTO bookings (booking_code,user_id,showtime_id,total_amount,discount_amount,
                                          promotion_id,hold_until) VALUES (%s,%s,%s,%s,%s,%s,%s)
                """, (code,uid,sid,total,discount,promo_id,until))
                bid = cursor.lastrowid
                for seat, price in prices.items():
                    cursor.execute("""
                        INSERT INTO showtime_seats (showtime_id,seat_id,status,held_until,booking_id)
                        VALUES (%s,%s,'Đang giữ',%s,%s)
                        ON DUPLICATE KEY UPDATE status='Đang giữ',held_until=%s,booking_id=%s
                    """, (sid,seat,until,bid,until,bid))
                    ticket = "T" + token_hex(12).upper()
                    cursor.execute("""
                        INSERT INTO tickets (ticket_code,qr_code,booking_id,seat_id,showtime_id,price)
                        VALUES (%s,%s,%s,%s,%s,%s)
                    """, (ticket,ticket,bid,seat,sid,price))
                for cid, qty in quantities.items():
                    cursor.execute("""
                        INSERT INTO booking_combos (booking_id,combo_id,quantity,unit_price) VALUES (%s,%s,%s,%s)
                    """, (bid,cid,qty,combo_prices[cid]))
                if promo_id:
                    cursor.execute("INSERT INTO promotion_usages (promotion_id,user_id,booking_id) VALUES (%s,%s,%s)",
                                   (promo_id,uid,bid))
                    cursor.execute("UPDATE promotions SET used_count=used_count+1 WHERE id=%s", (promo_id,))
                cursor.execute("INSERT INTO payments (booking_id,amount,method,txn_ref) VALUES (%s,%s,%s,%s)",
                               (bid,total,method,code))
                db.commit()
            except Exception:
                db.rollback()
                raise
        return jsonify(order=orders(uid,code)[0]),201

    def notify(cursor, user_id, kind, content):
        cursor.execute("""
            INSERT INTO notifications (recipient_id,type,channel,content,status,sent_at)
            VALUES (%s,%s,'push',%s,'Đã gửi',NOW())
        """, (user_id,kind,content))

    def update(bid, action, reference="", uid=None, reason=""):
        expire_due()
        db = get_db()
        with db.cursor(dictionary=True) as cursor:
            try:
                prior = first(cursor, "SELECT showtime_id FROM bookings WHERE id=%s", (bid,))
                if not prior:
                    abort(404, description="Không tìm thấy đơn.")
                show = lock_showtime(cursor, prior["showtime_id"])
                order = first(cursor, "SELECT *,hold_until>NOW() AS active FROM bookings WHERE id=%s FOR UPDATE",
                              (bid,))
                if not order or (uid is not None and order["user_id"]!=uid):
                    abort(404, description="Không tìm thấy đơn.")
                status, code, owner = order["status"],order["booking_code"],order["user_id"]
                before_start = show["start_time"] > show["db_now"]
                if action == "pay":
                    if status!=PENDING or not order["active"] or not before_start or show["status"]!="Mở bán":
                        abort(409, description="Đơn không còn chờ thanh toán.")
                    if first(cursor, "SELECT id FROM payments WHERE gateway_txn_id=%s LIMIT 1 FOR UPDATE", (reference,)):
                        abort(409, description="Mã giao dịch đã được sử dụng.")
                    cursor.execute("""
                        UPDATE payments SET status='Thành công',gateway_txn_id=%s,paid_at=NOW()
                        WHERE booking_id=%s AND status='Đang xử lý'
                    """, (reference,bid))
                    if cursor.rowcount!=1:
                        abort(409, description="Không tìm thấy giao dịch có thể xác nhận.")
                    cursor.execute("UPDATE bookings SET status='Đã thanh toán' WHERE id=%s", (bid,))
                    cursor.execute("UPDATE showtime_seats SET status='Đã bán',held_until=NULL WHERE booking_id=%s", (bid,))
                    notify(cursor,owner,"Vé điện tử",f"Đơn {code} đã thanh toán. Xem mã QR trong lịch sử đặt vé.")
                elif action == "cancel":
                    if status==CANCELLED:
                        db.commit()
                        return
                    if (status not in {PENDING,PAID} or not before_start or
                            (uid is not None and status==PAID and
                             show["start_time"]-show["db_now"]<timedelta(hours=2))):
                        abort(409, description="Đơn đã quá thời hạn hủy.")
                    tickets = query(cursor,"SELECT status FROM tickets WHERE booking_id=%s FOR UPDATE",(bid,))
                    if any(t["status"]=="Đã sử dụng" for t in tickets):
                        abort(409, description="Đơn có vé đã soát.")
                    reason = reason or ("Khách hàng yêu cầu hủy" if uid is not None else "Admin hủy đơn")
                    if status==PAID:
                        payment = first(cursor, """
                            SELECT id,amount,gateway_txn_id FROM payments WHERE booking_id=%s AND status='Thành công'
                            ORDER BY id LIMIT 1 FOR UPDATE
                        """, (bid,))
                        if not payment:
                            abort(409, description="Không tìm thấy giao dịch đã thanh toán.")
                        if not first(cursor,"SELECT id FROM refunds WHERE payment_id=%s LIMIT 1 FOR UPDATE",(payment["id"],)):
                            cursor.execute("INSERT INTO refunds (payment_id,amount,reason) VALUES (%s,%s,%s)",
                                           (payment["id"],payment["amount"],reason))
                        if (payment.get('gateway_txn_id') or '').startswith('DEMO-'):
                            cursor.execute("UPDATE refunds SET status='Đã hoàn tiền',refund_txn_id=%s,refunded_at=NOW() WHERE payment_id=%s AND status='Chờ xử lý'",('DEMO-R-'+token_hex(12),payment['id']))
                            notify(cursor,owner,'Hoàn tiền',f'Đơn {code} đã hoàn tiền mô phỏng.')
                    free(cursor,order,CANCELLED,reason)
                    if status==PAID and (payment.get('gateway_txn_id') or '').startswith('DEMO-'):
                        cursor.execute("UPDATE tickets SET status='Đã hoàn tiền' WHERE booking_id=%s AND status='Đã hủy'",(bid,))
                    notify(cursor,owner,"Hủy đơn",f"Đơn {code} đã hủy.")
                elif action == "refund":
                    if status!=CANCELLED:
                        abort(409, description="Cần hủy đơn trước khi xác nhận hoàn tiền.")
                    cursor.execute("""
                        UPDATE refunds f JOIN payments p ON p.id=f.payment_id
                        SET f.status='Đã hoàn tiền',f.refund_txn_id=%s,f.refunded_at=NOW()
                        WHERE p.booking_id=%s AND f.status='Chờ xử lý'
                    """, (reference,bid))
                    if cursor.rowcount!=1:
                        abort(409, description="Đơn không có yêu cầu hoàn tiền đang chờ.")
                    cursor.execute("UPDATE tickets SET status='Đã hoàn tiền' WHERE booking_id=%s", (bid,))
                    cursor.execute("""
                        UPDATE incidents SET status='Đã xử lý',updated_at=NOW()
                        WHERE booking_id=%s AND status='Chờ xử lý' AND action='Hoàn tiền'
                    """, (bid,))
                    notify(cursor,owner,"Hoàn tiền",f"Đơn {code} đã hoàn tiền.")
                db.commit()
            except Exception:
                db.rollback()
                raise

    @app.post("/api/bookings/<code>/demo-payment")
    @login_required
    def demo_payment(code):
        uid = customer()
        if os.getenv("DEMO_PAYMENTS") != "1":
            abort(404)
        data = body()
        method, result = data.get("method"), data.get("result")
        if not isinstance(method,str) or method not in METHODS or result not in ("success", "failure"):
            abort(400, description="Phương thức hoặc kết quả không hợp lệ.")
        expire_due()
        db = get_db()
        with db.cursor(dictionary=True) as cursor:
            try:
                order = first(cursor, "SELECT id,showtime_id FROM bookings WHERE booking_code=%s AND user_id=%s", (code,uid))
                if not order:
                    abort(404)
                show = lock_showtime(cursor, order['showtime_id'])
                b = first(cursor,"SELECT *,hold_until>NOW() AS active FROM bookings WHERE id=%s FOR UPDATE",(order['id'],))
                if b['status'] != PENDING or not b['active'] or show['start_time']<=show['db_now'] or show['status']!='Mở bán':
                    abort(409, description="Đơn không còn hiệu lực.")
                bid = b['id']
                cursor.execute("UPDATE payments SET status='Thất bại' WHERE booking_id=%s AND status='Đang xử lý'",(bid,))
                reference = 'DEMO-'+token_hex(16)
                cursor.execute("INSERT INTO payments (booking_id,amount,method,txn_ref,status,gateway_txn_id,paid_at) VALUES (%s,%s,%s,%s,%s,%s,IF(%s,NOW(),NULL))",
                    (bid,b['total_amount'],method,reference,'Thành công' if result=='success' else 'Thất bại',reference if result=='success' else None,result=='success'))
                if result=='success':
                    cursor.execute("UPDATE bookings SET status='Đã thanh toán' WHERE id=%s",(bid,))
                    cursor.execute("UPDATE showtime_seats SET status='Đã bán',held_until=NULL WHERE booking_id=%s",(bid,))
                    notify(cursor,uid,'Vé điện tử',f'Đơn {code} thanh toán mô phỏng thành công.')
                db.commit()
            except Exception:
                db.rollback(); raise
        if result=='success':
            send_ticket(bid)
        return jsonify(order=orders(uid,code)[0], simulated=True, success=result=='success')

    @app.post("/api/bookings/<code>/cancel")
    @login_required
    def cancel(code):
        uid = customer()
        booking = fetch_one("SELECT id FROM bookings WHERE booking_code=%s AND user_id=%s",(code,uid))
        if not booking:
            abort(404, description="Không tìm thấy đơn.")
        reason = body().get("reason","")
        if not isinstance(reason,str) or len(reason.strip())>255:
            abort(400, description="Lý do hủy không hợp lệ.")
        update(booking["id"],"cancel",uid=uid,reason=reason.strip())
        return jsonify(ok=True)

    @app.post("/api/console/orders/<int:bid>/action")
    @login_required
    def order_action(bid):
        if g.current_user["role"]!="Admin":
            abort(403, description="Chỉ Admin được thao tác.")
        data = body()
        action, reference = data.get("action"),data.get("reference","")
        if (action not in ("pay","cancel","refund") or not isinstance(reference,str)
                or (action!="cancel" and not 1<=len(reference.strip())<=64)):
            abort(400, description="Vui lòng nhập mã giao dịch đã đối soát.")
        if reference.strip().upper().startswith('DEMO-'):
            abort(400, description='Mã DEMO chỉ dành cho hệ thống mô phỏng.')
        update(bid,action,reference.strip())
        if action=="pay":
            send_ticket(bid)
        return jsonify(ok=True)

    @app.post("/api/bookings/<code>/resend")
    @login_required
    def resend(code):
        uid = customer()
        order = fetch_one("SELECT id FROM bookings WHERE booking_code=%s AND user_id=%s AND status='Đã thanh toán'", (code,uid))
        if not order:
            abort(404, description="Không tìm thấy vé đã thanh toán.")
        recent = fetch_one("SELECT id FROM notifications WHERE recipient_id=%s AND type='Vé điện tử' AND channel='email' AND created_at>NOW()-INTERVAL 60 SECOND LIMIT 1", (uid,))
        if recent:
            abort(429, description="Vui lòng đợi 60 giây trước khi gửi lại vé.")
        if not send_ticket(order['id']):
            abort(503, description="Chưa gửi được email; vé vẫn có trong lịch sử.")
        return jsonify(ok=True)

    @app.get("/api/tickets/<code>/qr")
    @login_required
    def ticket_qr(code):
        row = fetch_one("""
            SELECT t.qr_code FROM tickets t JOIN bookings b ON b.id=t.booking_id
            WHERE t.ticket_code=%s AND b.user_id=%s AND b.status='Đã thanh toán'
        """,(code,customer()))
        if not row:
            abort(404, description="Không tìm thấy vé.")
        buffer = BytesIO()
        qrcode.make(row["qr_code"]).save(buffer)
        buffer.seek(0)
        return send_file(buffer,mimetype="image/png")

    @app.post("/api/movies/<int:mid>/reviews")
    @login_required
    def review(mid):
        uid = customer()
        data = body()
        stars, comment = data.get("stars"),data.get("comment","")
        if type(stars) is not int or not 1<=stars<=5 or not isinstance(comment,str) or len(comment)>2000:
            abort(400, description="Đánh giá không hợp lệ.")
        db = get_db()
        with db.cursor(dictionary=True) as cursor:
            first(cursor,"SELECT id FROM users WHERE id=%s FOR UPDATE",(uid,))
            if not first(cursor,"""
                SELECT b.id FROM bookings b JOIN showtimes s ON s.id=b.showtime_id
                WHERE b.user_id=%s AND s.movie_id=%s AND b.status='Đã thanh toán' AND s.end_time<=NOW()
                LIMIT 1
            """,(uid,mid)):
                abort(403, description="Bạn chỉ có thể đánh giá sau suất chiếu đã mua.")
            if first(cursor,"SELECT id FROM reviews WHERE user_id=%s AND movie_id=%s",(uid,mid)):
                abort(409, description="Bạn đã đánh giá phim này.")
            cursor.execute("INSERT INTO reviews (user_id,movie_id,stars,comment) VALUES (%s,%s,%s,%s)",
                           (uid,mid,stars,comment.strip()))
            db.commit()
        return jsonify(ok=True),201

    return expire_due
