"""Optional SMTP delivery of authenticated ticket links."""

from email.message import EmailMessage
import os
import smtplib
import ssl
from urllib.parse import quote


def deliver_ticket(get_db, user, base_url):
    host, sender = os.getenv("SMTP_HOST"),os.getenv("SMTP_FROM")
    if not host or not sender:
        return None
    code = user["booking_code"]
    failure = None
    try:
        message = EmailMessage()
        message["From"],message["To"] = sender,user["email"]
        message["Subject"] = f"Vé điện tử PTT · {code}"
        message.set_content(f"Mở vé của đơn {code}: {base_url}/#ticket/{quote(code,safe='')}")
        context = ssl.create_default_context()
        secure = os.getenv("SMTP_SECURITY")=="ssl"
        port = int(os.getenv("SMTP_PORT", "465" if secure else "587"))
        relay = (smtplib.SMTP_SSL(host,port,timeout=5,context=context) if secure
                 else smtplib.SMTP(host,port,timeout=5))
        with relay:
            if not secure:
                relay.starttls(context=context)
            if os.getenv("SMTP_USER"):
                relay.login(os.environ["SMTP_USER"],os.getenv("SMTP_PASSWORD",""))
            relay.send_message(message)
    except (OSError,smtplib.SMTPException,ValueError) as error:
        failure = type(error).__name__
    db = get_db()
    with db.cursor() as cursor:
        cursor.execute("""
            INSERT INTO notifications (recipient_id,type,channel,content,status,log_message,sent_at)
            VALUES (%s,'Vé điện tử','email',%s,%s,%s,IF(%s,NOW(),NULL))
        """,(user["user_id"],f"Vé điện tử của đơn {code}.",
             "Thất bại" if failure else "Đã gửi",failure,failure is None))
        db.commit()
    return failure is None
