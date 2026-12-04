"""UI smoke tests with intercepted API fixtures; not a MySQL integration test.
Requires playwright and Chromium. Run: python tests/browser_mock.py
"""
import json, threading, datetime, os, shutil
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0), partial(Quiet,directory=str(ROOT/'public')))
threading.Thread(target=server.serve_forever,daemon=True).start()
day=(datetime.date.today()+datetime.timedelta(days=3)).isoformat()
movies=[dict(id=i,title=f'Phim {i}',genre='Hành động',language='Tiếng Anh - Phụ đề Việt' if i%2 else 'Lồng tiếng',duration=120,release='2026-01-01',director='A',actors='B',description='Mô tả',ageRating='P',rating=4,reviewCount=1,status='Đang chiếu',image='logo.jpg',trailer='') for i in range(1,16)]
user=dict(id=1,name='Khách demo',email='demo@example.test',phone='0900000001',birthday='',role='customer',hasPassword=True)
state={'user':None,'orders':[],'requests':[]}
order=dict(id='PTTTEST01',showtimeId=1,status='Chờ thanh toán',movieId=1,movieTitle='Phim 1',cinema='Rạp A',room='P1',format='2D',total=96000,date=day,time='19:00',holdUntil='19:00',holdSeconds=600,createdDate=datetime.date.today().isoformat(),seats=['A1'],tickets=[],customer={'name':user['name'],'email':user['email']},canCancel=True,canReview=False,paidAmount=0,refundStatus=None,demoPayment=True,combos=[],payments=[])

def handle(route):
    req=route.request; path=req.url.split('/api/',1)[1].split('?')[0]; verb=req.method
    data=req.post_data_json if req.post_data else {}; state['requests'].append((verb,path,data)); code=200
    if path=='auth/me':
        if state['user']: out={'user':state['user']}
        else: code=401;out={'message':'Chưa đăng nhập'}
    elif path=='auth/register':
        assert data['confirm']==data['password'] and data['terms']=='on'; out={'ok':True};code=201
    elif path=='auth/login': state['user']=user;out={'user':user}
    elif path=='movies':out={'movies':movies}
    elif path=='featured':out={'featured':[]}
    elif path=='schedule':out={'cinemas':[dict(id=1,name='Rạp A',address='A',phone='')],'showtimes':[dict(id=1,movieId=1,cinemaId=1,cinema='Rạp A',room='P1',format='2D',date=day,time='19:00',endTime='21:00',free=10)]}
    elif path=='combos':out={'combos':[dict(id=1,name='Combo A',description='Bắp nước',price=25000)]}
    elif path=='promotions':out={'promotions':[dict(id=1,code='TEST10',type='percent',value=10,minOrder=0,endDate=day)]}
    elif path=='ticket-prices':out={'prices':[dict(seatType='Thường',format='2D',dayType=t,price=90000,effectiveFrom='2026-01-01',timeFrom='00:00',timeTo='23:59') for t in ['Thường','Cuối tuần']]}
    elif path=='showtimes/1/seats':out={'showtimeId':1,'format':'2D','seats':[dict(id=i,row='A',number=i,type='Thường',status='Trống' if i!=10 else 'Đã bán') for i in range(1,11)]}
    elif path=='movies/1/reviews':out={'reviews':[dict(name='Khách A',stars=5,comment='Hay',date=day)]}
    elif path=='notifications':out={'notifications':[]}
    elif path=='bookings' and verb=='GET':out={'orders':state['orders']}
    elif path=='bookings' and verb=='POST':
        order.update(total=data['total'],seats=['A1'],combos=[{'name':'Combo A','quantity':1}] if data['combos'] else []);state['orders']=[order];out={'order':order};code=201
    elif path=='bookings/PTTTEST01/demo-payment':
        if data['result']=='success':order.update(status='Đã thanh toán',demoPayment=False,paidAmount=order['total'],tickets=[dict(code='TTEST',seat='A1')]);
        out={'order':order,'success':data['result']=='success'}
    elif path=='bookings/PTTTEST01/resend':out={'ok':True}
    elif path=='bookings/PTTTEST01/cancel':order.update(status='Đã hủy',canCancel=False,tickets=[],refundStatus='Đã hoàn tiền');out={'ok':True}
    elif path=='tickets/TTEST/qr':
        route.fulfill(status=200,content_type='image/png',body=(ROOT/'image.png').read_bytes());return
    else: code=404;out={'message':'Fixture chưa có: '+path}
    route.fulfill(status=code,content_type='application/json',body=json.dumps(out,ensure_ascii=False))

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or shutil.which('chromium'),args=['--no-sandbox'])
    page=browser.new_page(); page.set_default_timeout(8000); errors=[];page.on('pageerror',lambda error:errors.append(str(error)));page.route('**/api/**',handle)
    base='http://127.0.0.1:'+str(server.server_port)+'/'
    page.goto(base+'#register');page.locator('#register-form').wait_for();
    for name,value in [('name','Khách demo'),('email',user['email']),('phone',user['phone']),('password','Test123456'),('confirm','Test123456')]:page.locator(f'#register-form [name={name}]').fill(value)
    page.locator('[name=terms]').check();page.locator('#register-form button[type=submit]').click();page.wait_for_url('**/#login');print('PASS UC01 UI: đăng ký -> đăng nhập')
    page.locator('#login-form [name=email]').fill(user['phone']);page.locator('#login-form [name=password]').fill('Test123456');page.locator('#login-form button[type=submit]').click();page.wait_for_url('**/#home');print('PASS UC02 UI: nhận số điện thoại, chuyển trang chủ')
    page.locator('#search-input').fill('Phim');page.locator('#search-form').evaluate('(f)=>f.requestSubmit()');page.wait_for_url('**/#movies');page.wait_for_function('document.querySelectorAll(".movie-card").length===12');page.locator('[data-action=movie-page][data-page="2"]').click();assert page.locator('.movie-card').count()==3;page.locator('#filter-form [name=language]').select_option('Lồng tiếng');page.locator('#filter-form button[type=submit]').click();assert page.locator('.movie-card').count()==7;print('PASS UC04 UI: phân trang và lọc ngôn ngữ')
    page.evaluate('navigate("detail/1")');page.locator('[data-action=book]').wait_for();page.locator('#approved-reviews').get_by_text('Hay').wait_for();page.locator('[data-action=book]').click();page.wait_for_url('**/#seats');page.locator('[data-seat=A1]').wait_for();assert page.locator('[data-seat=A10]').is_disabled();page.locator('[data-seat=A1]').click();page.evaluate('navigate("combos")');page.locator('[data-action=quantity][data-change="1"]').first.click();page.evaluate('navigate("checkout")');page.locator('#coupon-input').fill('test10');page.locator('[data-action=apply-coupon]').click();page.locator('#checkout-form input[type=checkbox]').check();page.locator('#checkout-form button[type=submit]').click();page.wait_for_url('**/#ticket/PTTTEST01');page.locator('#demo-payment-form').wait_for();assert state['orders'][0]['total']==109500, state['orders'];print('PASS UC05–10 UI: suất, ghế bán vô hiệu, combo, mã giảm, tạo đơn')
    page.locator('#demo-payment-form [name=result]').select_option('failure');page.locator('#demo-payment-form button').click();page.get_by_text('Thanh toán mô phỏng thất bại, có thể thử lại.',exact=True).wait_for();page.locator('#demo-payment-form [name=result]').select_option('success');page.locator('#demo-payment-form button').click();page.get_by_role('heading',name='Vé điện tử').wait_for();page.locator('[data-action=resend-ticket]').click();page.get_by_text('Đã gửi email vé.',exact=True).wait_for();print('PASS UC09/29/31 UI: thất bại, thử lại, vé QR, gửi lại (fixture)')
    page.evaluate('navigate("history")');page.locator('#history-filter').wait_for();page.locator('#history-filter [name=status]').select_option('Đã hủy');page.locator('#history-filter button[type=submit]').click();assert page.locator('tbody tr').count()==1 and 'Chưa có' in page.locator('tbody').inner_text();page.locator('[data-action=clear-history]').click();page.locator('[data-action=cancel-order]').click();page.locator('#cancel-reason').fill('Đổi kế hoạch');page.locator('[data-action=confirm-cancel]').click();page.get_by_text('Đã hủy',exact=True).first.wait_for();print('PASS UC11/12 UI: lọc lịch sử, hủy đơn (fixture)')
    assert not errors,errors
    print('PASS: Không có lỗi JavaScript runtime trong các luồng UI trên.');browser.close()
server.shutdown()
