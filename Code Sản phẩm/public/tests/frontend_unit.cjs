// Test actual frontend rendering/calculation functions using minimal DOM and fixture data.
// Not a browser test, not an API integration test.
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const path=require('node:path');
const nodes=new Map(); const node=()=>({innerHTML:'',style:{},dataset:{},classList:{toggle(){}},addEventListener(){},textContent:'',value:''});
const document={querySelector(s){if(!nodes.has(s))nodes.set(s,node());return nodes.get(s)},addEventListener(){},querySelectorAll(){return []},getElementById(){return null}};
const ctx=vm.createContext({document,window:{addEventListener(){}},location:{hash:'#movies',search:''},localStorage:{getItem(){return null},setItem(){}},setInterval(){},setTimeout(){},clearTimeout(){},URLSearchParams,console,Intl,fetch(){return Promise.resolve({ok:true,json:()=>Promise.resolve({reviews:[]})})}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/script.js'),'utf8'),ctx);
function run(code){return vm.runInContext(code,ctx)}
let passed=0;function test(label,fn){fn();passed++;console.log('PASS '+label)}
run(`movies=Array.from({length:15},(_,i)=>({id:i+1,title:'Phim '+(i+1),genre:'Hành động',language:i%2?'Lồng tiếng':'Phụ đề',duration:120,release:'2026-01-01',image:'logo.jpg'})); cinemas=['Rạp A']; showtimes=[{id:1,movieId:1,cinema:'Rạp A',date:'2099-01-01',time:'19:00',format:'2D',free:2}]; booking={movieId:1,cinema:'Rạp A',date:'2099-01-01',time:'19:00',showtimeId:1,seats:['A1'],quantities:[1],coupon:'TEST10'}; seatMap={showtimeId:1,format:'2D',seats:[{id:1,row:'A',number:1,type:'Thường',status:'Trống'},{id:2,row:'A',number:2,type:'Thường',status:'Đã bán'}]}; combos=[{id:1,price:25000,name:'Combo A',description:'Bắp',icon:'🍿'}]; promotions=[{code:'TEST10',type:'percent',value:10,minOrder:0,endDate:'2099-01-01'}]; ticketPrices=['Thường','Cuối tuần'].map(dayType=>({dayType,seatType:'Thường',format:'2D',price:90000,effectiveFrom:'2026-01-01',timeFrom:'00:00',timeTo:'23:59'}));`);
const html=()=>nodes.get('#app').innerHTML;
test('UC04 phân trang 12/15',()=>{run('renderMovies()');assert.equal((html().match(/class="movie-card"/g)||[]).length,12);run('moviePage=2; renderMovies()');assert.equal((html().match(/class="movie-card"/g)||[]).length,3)});
test('UC04 lọc ngôn ngữ đúng',()=>{run('selectedLanguage="Lồng tiếng"; moviePage=1; renderMovies()');assert.equal((html().match(/class="movie-card"/g)||[]).length,7)});
test('UC04 lọc theo rạp, ngày, định dạng',()=>{run('selectedLanguage=""; selectedCinema="Rạp A"; selectedDate="2099-01-01"; selectedFormat="2D"; renderMovies()');assert.equal((html().match(/class="movie-card"/g)||[]).length,1);run('selectedFormat="3D";renderMovies()');assert.match(html(),/Không tìm thấy phim phù hợp/)});
test('UC07 ghế đã bán không chọn được',()=>{const s=run('renderSeatMap()');assert.match(s,/data-seat="A2"[\s\S]*?disabled/);assert.match(s,/data-seat="A1"/)});
test('UC08/10 tính tiền vé, combo, giảm 10%',()=>{assert.equal(run('calculateTotal().total'),109500);assert.equal(run('calculateTotal().discount'),11500)});
test('UC10 mã không tồn tại hoặc chưa đạt tối thiểu',()=>{assert.equal(run('promoDiscount("NONE",115000)'),0);run('promotions[0].minOrder=200000');assert.equal(run('promoDiscount("TEST10",115000)'),0)});
test('UC01 đăng ký có điều khoản và xác nhận mật khẩu',()=>{run('renderAuth(true)');assert.match(html(),/name="terms" required/);assert.match(html(),/name="confirm"/)});
test('UC02 đăng nhập chấp nhận số điện thoại',()=>{run('renderAuth(false)');assert.match(html(),/Email hoặc số điện thoại/);assert.match(html(),/name="email"\s+type="text"/)});
test('UC04 escape dữ liệu hiển thị',()=>{assert.equal(run(`escapeHTML('<script>')`),'&lt;script&gt;')});
console.log(`${passed} tests passed (VM, fixture; no browser/database).`);
