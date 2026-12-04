"""Customer registration, profile editing, password changes and optional OAuth."""

from datetime import date
import os
import re
from urllib.parse import urlencode

from authlib.integrations.base_client.errors import OAuthError
from authlib.integrations.flask_client import OAuth
from flask import abort, g, jsonify, redirect, request, session
from mysql.connector import IntegrityError
from requests import RequestException
from werkzeug.security import check_password_hash, generate_password_hash
from ticket_email import deliver_notification


def register_customer_accounts(app, get_db, fetch_one, find_user, public_user, login_required, is_locked, base_url):
    def data():
        value = request.get_json(silent=True)
        if not isinstance(value, dict):
            abort(400, description="Dữ liệu không hợp lệ.")
        return value

    def fields(payload):
        name, phone, birth = payload.get("name"),payload.get("phone",""),payload.get("birthday","")
        if (not isinstance(name,str) or not 1<=len(name.strip())<=255 or not isinstance(phone,str)
                or (phone.strip() and not re.fullmatch(r"[+]?[0-9]{8,15}",phone.strip()))
                or not isinstance(birth,str)):
            abort(400, description="Tên, số điện thoại hoặc ngày sinh không hợp lệ.")
        try:
            birthday = date.fromisoformat(birth) if birth else None
        except ValueError:
            abort(400, description="Ngày sinh không hợp lệ.")
        if birthday and birthday>date.today():
            abort(400, description="Ngày sinh không được ở tương lai.")
        return name.strip(),phone.strip() or None,birthday

    def password(value):
        if not isinstance(value,str) or not 8<=len(value)<=256:
            abort(400, description="Mật khẩu cần từ 8 đến 256 ký tự.")
        return generate_password_hash(value)

    def save(sql,args):
        db = get_db()
        with db.cursor() as cursor:
            try:
                cursor.execute(sql,args)
                result = cursor.lastrowid
                db.commit()
                return result
            except Exception:
                db.rollback()
                raise

    def sign_in(user_id):
        session.clear()
        session["user_id"] = user_id
        session.permanent = True

    @app.post("/api/auth/register")
    def register():
        payload = data()
        email = payload.get("email")
        if (not isinstance(email,str) or len(email.strip())>100 or
                not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+",email.strip())):
            abort(400, description="Email không hợp lệ.")
        name,phone,birthday = fields(payload)
        if session.get("user_id"):
            abort(409, description="Hãy đăng xuất trước khi đăng ký.")
        if not phone or payload.get("terms") not in (True, "on"):
            abort(400, description="Cần số điện thoại và đồng ý điều khoản.")
        if payload.get("confirm") != payload.get("password"):
            abort(400, description="Mật khẩu nhập lại chưa khớp.")
        try:
            user_id = save("""
                INSERT INTO users (full_name,email,phone,date_of_birth,password_hash)
                VALUES (%s,%s,%s,%s,%s)
            """,(name,email.strip().lower(),phone,birthday,password(payload.get("password"))))
        except IntegrityError as error:
            if error.errno != 1062:
                raise
            abort(409, description="Email hoặc số điện thoại đã được sử dụng.")
        deliver_notification(get_db, user_id, email.strip().lower(), "Đăng ký", "Đăng ký tài khoản PTT Cinema thành công. Bạn có thể đăng nhập.")
        return jsonify(ok=True),201

    @app.patch("/api/auth/profile")
    @login_required
    def update_profile():
        uid = g.current_user["id"]
        try:
            save("UPDATE users SET full_name=%s,phone=%s,date_of_birth=%s WHERE id=%s",
                 (*fields(data()),uid))
        except IntegrityError as error:
            if error.errno != 1062:
                raise
            abort(409, description="Số điện thoại đã được sử dụng.")
        return jsonify(user=public_user(find_user(uid)))

    @app.post("/api/auth/password")
    @login_required
    def change_password():
        payload = data()
        old = payload.get("currentPassword")
        original = g.current_user["password_hash"]
        if payload.get('confirm') != payload.get('password'):
            abort(400, description='Mật khẩu nhập lại chưa khớp.')
        if original and (not isinstance(old,str) or len(old)>256 or not check_password_hash(original,old)):
            abort(400, description="Mật khẩu hiện tại không hợp lệ.")
        if not original and not g.current_user.get('social_provider'):
            abort(403, description='Không thể thiết lập mật khẩu cho tài khoản này.')
        db = get_db()
        with db.cursor() as cursor:
            cursor.execute("UPDATE users SET password_hash=%s WHERE id=%s AND password_hash<=>%s",
                           (password(payload.get("password")),g.current_user["id"],original))
            if not cursor.rowcount:
                db.rollback()
                abort(409, description="Mật khẩu đã thay đổi. Hãy thử lại.")
            db.commit()
        return jsonify(ok=True)

    oauth = OAuth(app)
    providers = {"google":"Google", "facebook":"Facebook"}
    config = {
        "google": {"server_metadata_url":"https://accounts.google.com/.well-known/openid-configuration",
                   "client_kwargs":{"scope":"openid email profile"}},
        "facebook": {"authorize_url":"https://www.facebook.com/v23.0/dialog/oauth",
                     "access_token_url":"https://graph.facebook.com/v23.0/oauth/access_token",
                     "api_base_url":"https://graph.facebook.com/v23.0/",
                     "client_kwargs":{"scope":"email public_profile","token_endpoint_auth_method":"client_secret_post"}},
    }
    for provider, options in config.items():
        client_id = os.getenv(provider.upper()+"_CLIENT_ID")
        secret = os.getenv(provider.upper()+"_CLIENT_SECRET")
        if client_id and secret:
            oauth.register(provider,client_id=client_id,client_secret=secret,**options)

    def auth_error(message):
        return redirect("/?"+urlencode({"auth_error":message})+"#login")

    @app.get("/api/auth/social/<provider>")
    def social_start(provider):
        client = oauth.create_client(provider) if provider in providers else None
        if not client:
            return auth_error("Phương thức này chưa được cấu hình.")
        try:
            return client.authorize_redirect(f"{base_url}/api/auth/social/{provider}/callback")
        except (OAuthError,RequestException,ValueError):
            return auth_error("Không kết nối được dịch vụ đăng nhập.")

    @app.get("/api/auth/social/<provider>/callback")
    def social_callback(provider):
        client = oauth.create_client(provider) if provider in providers else None
        if not client:
            return auth_error("Phương thức này chưa được cấu hình.")
        try:
            token = client.authorize_access_token()
            if provider=="google":
                userinfo = token.get("userinfo") or {}
                subject = userinfo.get("sub")
                email = userinfo.get("email") if userinfo.get("email_verified") is True else None
            else:
                response = client.get("me",params={"fields":"id,name,email"},token=token,timeout=10)
                response.raise_for_status()
                userinfo = response.json()
                subject,email = userinfo.get("id"),userinfo.get("email")
        except (OAuthError,RequestException,ValueError):
            return auth_error("Không xác minh được thông tin đăng nhập.")
        if not isinstance(subject,str) or not 1<=len(subject)<=100:
            return auth_error("Mã tài khoản không hợp lệ.")
        provider_name = providers[provider]
        user = fetch_one("SELECT id FROM users WHERE social_provider=%s AND social_id=%s",(provider_name,subject))
        if user:
            current = find_user(user["id"])
            if not current or current["role"]!="Khách hàng" or is_locked(current):
                return auth_error("Tài khoản không thể đăng nhập.")
            uid = user["id"]
            save("UPDATE users SET last_login_at=NOW() WHERE id=%s",(uid,))
        else:
            if not isinstance(email,str) or not 1<=len(email.strip())<=100 or "@" not in email:
                return auth_error("Tài khoản cần email để đăng ký.")
            name = str(userinfo.get("name") or email).strip()[:255] or email
            try:
                uid = save("""
                    INSERT INTO users (full_name,email,social_provider,social_id,last_login_at)
                    VALUES (%s,%s,%s,%s,NOW())
                """,(name,email.strip().lower(),provider_name,subject))
            except IntegrityError as error:
                if error.errno!=1062:
                    raise
                return auth_error("Email đã có tài khoản. Hãy sử dụng phương thức đã đăng ký.")
        sign_in(uid)
        return redirect("/#profile")
