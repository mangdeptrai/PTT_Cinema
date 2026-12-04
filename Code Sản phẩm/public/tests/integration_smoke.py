"""Test Flask + MySQL on an isolated demo database; writes test users/orders.
Never run against production or a database with important data.
Set PTT_TEST_DB=1 and DEMO_PAYMENTS=1. Import demo SQL first, configure .env.
"""
import os, sys, uuid, datetime
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
if os.getenv('PTT_TEST_DB')!='1': raise SystemExit('Chỉ chạy trên CSDL thử nghiệm riêng: đặt PTT_TEST_DB=1 trước.')
os.environ['DEMO_PAYMENTS']='1'
# No test email should be sent externally.
os.environ['SMTP_HOST']='';os.environ['SMTP_FROM']=''
from app import app, get_db
from werkzeug.security import generate_password_hash

def ok(res,status=200):
    assert res.status_code==status,(res.status_code,res.get_json());return res.get_json()

def new_user(role):
    ident=uuid.uuid4().hex[:12]; email=ident+'@example.test'; phone='09'+str(int(ident[:8],16)).zfill(10)[-10:];password='Test@Cinema2026'
    with app.app_context():
        db=get_db()
        with db.cursor() as c:
            c.execute('INSERT INTO users(full_name,email,phone,password_hash,role) VALUES(%s,%s,%s,%s,%s)',('Integration '+role,email,phone,generate_password_hash(password),role));uid=c.lastrowid;db.commit()
    return uid,email,phone,password

def login(client,user,phone=False):
    return ok(client.post('/api/auth/login',json={'email':user[2 if phone else 1],'password':user[3]}))['user']

with app.test_client() as guest:
    ok(guest.get('/api/health'));ok(guest.get('/api/movies'));ok(guest.get('/api/schedule'));ok(guest.get('/api/combos'));ok(guest.get('/api/promotions'));ok(guest.get('/api/ticket-prices'))
    assert guest.get('/api/bookings').status_code==401
    assert guest.get('/api/console/data/orders').status_code==401
    print('PASS public catalog, anonymous access control')
admin=app.test_client();staff=app.test_client();customer=app.test_client();other=app.test_client()
au=new_user('Admin');su=new_user('Nhân viên');cu=new_user('Khách hàng');ou=new_user('Khách hàng')
assert login(admin,au)['role']=='admin';assert login(staff,su)['role']=='staff';assert login(customer,cu,True)['role']=='customer';login(other,ou)
assert customer.get('/api/console/data/orders').status_code==403
assert customer.get('/api/staff/options').status_code==403
for name in ('users','cinemas','rooms','movies','showtimes','prices','combos','promotions','orders','reviews'):
    ok(admin.get('/api/console/data/'+name))
ok(admin.get('/api/console/lookups'));ok(staff.get('/api/staff/options'))
print('PASS role checks, admin read endpoints and staff options')
with app.app_context():
    db=get_db()
    with db.cursor(dictionary=True) as c:
        c.execute("SELECT r.id AS room_id,s.id AS seat_id,s.seat_type,m.id AS movie_id,m.duration_minutes FROM rooms r JOIN seats s ON s.room_id=r.id JOIN cinemas ci ON ci.id=r.cinema_id CROSS JOIN movies m WHERE s.is_blocked=0 AND ci.status='Hoạt động' AND m.status='Đang chiếu' ORDER BY r.id,s.id,m.id LIMIT 1");fixture=c.fetchone();assert fixture,'No demo cinema/seat/movie'
        c.execute("SELECT DATE_ADD(NOW(),INTERVAL 7 DAY) AS future");start=c.fetchone()['future'].replace(hour=19,minute=0,second=0,microsecond=0)
        # Dedicated test showing at an available time (no mutation of existing shows).
        for d in range(14):
            end=start+datetime.timedelta(minutes=fixture['duration_minutes']);c.execute("SELECT id FROM showtimes WHERE room_id=%s AND status='Mở bán' AND start_time<%s AND end_time>%s",(fixture['room_id'],end,start));
            if not c.fetchall():break
            start+=datetime.timedelta(days=1)
        c.execute("INSERT INTO showtimes(movie_id,room_id,start_time,end_time,format,status) VALUES(%s,%s,%s,%s,'2D','Mở bán')",(fixture['movie_id'],fixture['room_id'],start,end));sid=c.lastrowid
        day='Cuối tuần' if start.weekday()>=5 else 'Thường'
        c.execute("SELECT price FROM ticket_prices WHERE seat_type=%s AND format='2D' AND day_type IN (%s,'Thường') AND DATE(effective_from)<=DATE(%s) AND TIME(%s) BETWEEN time_from AND time_to ORDER BY (day_type=%s) DESC,effective_from DESC,id LIMIT 1",(fixture['seat_type'],day,start,start,day));price=c.fetchone();assert price,'No price rule';db.commit()
payload={'showtimeId':sid,'seatIds':[fixture['seat_id']],'method':'QR','total':int(price['price'])+6000,'requestId':uuid.uuid4().hex,'coupon':'','combos':[]}
order=ok(customer.post('/api/bookings',json=payload),201)['order'];code=order['id'];assert order['status']=='Chờ thanh toán'
assert ok(customer.post('/api/bookings',json=payload))['order']['id']==code
assert other.post('/api/bookings',json={**payload,'requestId':uuid.uuid4().hex}).status_code==409
assert other.post('/api/bookings/'+code+'/cancel',json={'reason':'test'}).status_code==404
assert any(o['booking_code']==code for o in ok(admin.get('/api/console/data/orders'))['rows'])
print('PASS order saved in MySQL, idempotency, seat lock, ownership, admin sees order')
res=ok(customer.post('/api/bookings/'+code+'/demo-payment',json={'method':'QR','result':'failure'}));assert not res['success'];assert res['order']['status']=='Chờ thanh toán'
res=ok(customer.post('/api/bookings/'+code+'/demo-payment',json={'method':'Ví điện tử','result':'success'}));assert res['success'];assert res['order']['status']=='Đã thanh toán';ticket=res['order']['tickets'][0]['code']
assert customer.get('/api/tickets/'+ticket+'/qr').status_code==200
assert other.get('/api/tickets/'+ticket+'/qr').status_code==404
assert customer.post('/api/bookings/'+code+'/demo-payment',json={'method':'QR','result':'success'}).status_code==409
print('PASS simulated failure/retry, payment, QR ownership, duplicate protection')
ok(customer.post('/api/bookings/'+code+'/cancel',json={'reason':'Integration test'}))
row=next(o for o in ok(customer.get('/api/bookings'))['orders'] if o['id']==code)
assert row['status']=='Đã hủy' and row['refundStatus']=='Đã hoàn tiền'
print('PASS cancellation and simulated refund; check admin reports manually')
print('Test data remains in disposable DB. No actual payment or email was sent.')
