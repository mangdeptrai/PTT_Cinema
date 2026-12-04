"""SMTP notifications, with explicit delivery status and bounded retry."""
from email.message import EmailMessage
import os
import smtplib
import ssl
from urllib.parse import quote


def deliver_notification(get_db, user_id, address, kind, content, attachment=None):
    host, sender = os.getenv("SMTP_HOST"), os.getenv("SMTP_FROM")
    failure = "SMTP chưa cấu hình" if not host or not sender else None
    if not failure:
        for attempt in range(3):
            try:
                message = EmailMessage()
                message["From"], message["To"] = sender, address
                message["Subject"] = f"PTT Cinema · {kind}"
                message.set_content(content)
                if attachment:
                    for filename, image in attachment:
                        message.add_attachment(image, maintype="image", subtype="png", filename=filename)
                context = ssl.create_default_context()
                secure = os.getenv("SMTP_SECURITY") == "ssl"
                port = int(os.getenv("SMTP_PORT", "465" if secure else "587"))
                relay = (smtplib.SMTP_SSL(host, port, timeout=5, context=context) if secure
                         else smtplib.SMTP(host, port, timeout=5))
                with relay:
                    if not secure:
                        relay.starttls(context=context)
                    if os.getenv("SMTP_USER"):
                        relay.login(os.environ["SMTP_USER"], os.getenv("SMTP_PASSWORD", ""))
                    relay.send_message(message)
                failure = None
                break
            except (OSError, smtplib.SMTPException, ValueError) as error:
                failure = type(error).__name__
    db = get_db()
    with db.cursor() as cursor:
        cursor.execute("""INSERT INTO notifications (recipient_id,type,channel,content,status,log_message,sent_at)
            VALUES (%s,%s,'email',%s,%s,%s,IF(%s,NOW(),NULL))""",
            (user_id, kind, content, "Thất bại" if failure else "Đã gửi", failure, failure is None))
        db.commit()
    return failure is None


def deliver_ticket(get_db, user, base_url):
    from io import BytesIO
    import qrcode
    code = user["booking_code"]
    with get_db().cursor(dictionary=True) as cursor:
        cursor.execute("""SELECT t.ticket_code,t.qr_code,CONCAT(s.row_label,s.seat_number) AS seat,
            m.title,sh.start_time,r.name AS room,c.name AS cinema
            FROM tickets t JOIN seats s ON s.id=t.seat_id JOIN showtimes sh ON sh.id=t.showtime_id
            JOIN movies m ON m.id=sh.movie_id JOIN rooms r ON r.id=sh.room_id JOIN cinemas c ON c.id=r.cinema_id
            JOIN bookings b ON b.id=t.booking_id WHERE b.booking_code=%s AND b.status='Đã thanh toán' AND t.status='Chưa sử dụng'""", (code,))
        tickets = cursor.fetchall()
    if not tickets:
        return False
    attachments = []
    lines = [f"Vé điện tử của đơn {code}", f"{base_url}/#ticket/{quote(code,safe='')}"]
    for t in tickets:
        lines.append(f"{t['title']} · {t['start_time']} · {t['cinema']} · {t['room']} · Ghế {t['seat']} · {t['ticket_code']}")
        buf = BytesIO(); qrcode.make(t['qr_code']).save(buf, format='PNG')
        attachments.append((t['ticket_code']+'.png',buf.getvalue()))
    return deliver_notification(get_db, user['user_id'], user['email'], 'Vé điện tử', '\n'.join(lines), attachments)
