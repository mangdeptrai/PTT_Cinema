"use strict";


/* =========================
   HÀM TIỆN ÍCH
========================= */

const $ = (selector) => document.querySelector(selector);

const app = $("#app");
const SOCIAL_LOGIN_ENABLED = false; // đổi thành true khi đã có khóa trong .env
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    const characters = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };

    return characters[character];
  });
}

function money(value) {
  return new Intl.NumberFormat("vi-VN").format(value) + " đ";
}

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem("ptt-" + key);

    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem("ptt-" + key, JSON.stringify(value));
  } catch {
    showToast("Trình duyệt không cho phép lưu dữ liệu.");
  }
}

let toastTimer;

function showToast(message) {
  const toast = $("#toast");

  toast.textContent = message;
  toast.style.display = "block";

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.style.display = "none";
  }, 3500);
}

function openModal(content) {
  $("#modal-content").innerHTML = content;
  $("#modal").showModal();
}

function closeModal() {
  $("#modal").close();
}

$("#modal-close").addEventListener("click", closeModal);

$("#modal").addEventListener("click", (event) => {
  if (event.target === $("#modal")) {
    closeModal();
  }
});

function navigate(route) {
  if (location.hash === "#" + route) {
    render();
  } else {
    location.hash = route;
  }
}

/* =========================
   DỮ LIỆU PHIM VÀ COMBO
========================= */

/* Toàn bộ dữ liệu bên dưới được tải từ MySQL qua app.py */
const initialMovies = [];

let combos = [];
let promotions = [];
let ticketPrices = [];
let seatMap = null;
let seatMapLoading = null;
let serverNotifications = [];

function emptyQuantities() {
  return combos.map(() => 0);
}

/* Rạp, suất chiếu và phim nổi bật được tải từ MySQL (app.py) */
let cinemas = [];
let cinemaInfo = [];
let showtimes = [];
let featured = [];
function getRole() {
  return profile?.role || "guest";
}

function getDashboard() {
  switch (getRole()) {
    case "admin":
      return "admin/movies";

    case "staff":
      return "staff/seats";

    default:
      return "profile";
  }
}
let movies = initialMovies;
let profile = null;
let orders = [];
let orderLoad = null;
let ordersOwner = null;
let ordersError = "";
let submittingBooking = false;

async function customerApi(url, method = "GET", data) {
  const response = await fetch(url, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || "Không thể thực hiện yêu cầu.");
  return result;
}

function resetCustomerOrders() {
  orders = [];
  orderLoad = null;
  ordersOwner = null;
  ordersError = "";
  serverNotifications = [];
}

function refreshOrders() {
  if (profile?.role !== "customer") return;
  if (orderLoad) return orderLoad;
  const owner = profile.id;
  ordersError = "";
  const load = customerApi("/api/bookings").then(result => {
    if (profile?.id !== owner || orderLoad !== load) return;
    orders = result.orders;
    ordersOwner = owner;
  }).catch(error => {
    if (profile?.id === owner && orderLoad === load) ordersError = error.message;
  }).finally(() => {
    if (orderLoad !== load) return;
    orderLoad = null;
    if (/^#(history|ticket|notifications)([/]|$)/.test(location.hash)) render();
  });
  orderLoad = load;
  return load;
}

function ordersMessage() {
  if (!orderLoad && !ordersError) refreshOrders();
  return `<p class="empty">${escapeHTML(ordersError || "Đang tải đơn đặt vé…")}</p>
    ${ordersError ? '<button data-action="reload-orders">Thử lại</button>' : ''}`;
}

let booking = readStorage("booking", {
  movieId: 2,
  cinema: "",
  date: "2026-11-13",
  time: "22:30",
  seats: [],
  quantities: [],
  coupon: ""
});

let searchQuery = "";
let selectedGenres = [];
let selectedLanguage = "";
let sortOrder = "newest";
let heroIndex = 0;

function currentMovie() {
  return movies.find((movie) => movie.id === booking.movieId)
    || movies[0];
}

function saveBooking() {
  writeStorage("booking", booking);
}

/* Phí dịch vụ trên mỗi đơn (chưa có bảng riêng trong SQL) */
const SERVICE_FEE = 6000;

function dayTypeOf(date) {
  const [year, month, day] = date.split("-").map(Number);
  const weekday = new Date(year, month - 1, day).getDay();

  return weekday === 0 || weekday === 6 ? "Cuối tuần" : "Thường";
}

function seatTypeOf(seat) {
  const item = seatMap?.seats?.find((entry) => {
    return entry.row + entry.number === seat;
  });

  return item?.type || "Thường";
}

/* Giá vé lấy từ bảng ticket_prices theo loại ghế, định dạng, ngày, giờ */
function ticketPrice(seatType) {
  const format = seatMap?.format || booking.format || "2D";
  const time = booking.time || "00:00";

  const find = (dayType) => ticketPrices.find((item) => {
    return item.seatType === seatType
      && item.format === format
      && item.dayType === dayType
      && item.effectiveFrom <= booking.date
      && item.timeFrom <= time
      && time <= item.timeTo;
  });

  return (find(dayTypeOf(booking.date)) || find("Thường"))?.price ?? 0;
}

function promoDiscount(code, subtotal) {
  const promo = promotions.find((item) => item.code === code);

  if (!promo || subtotal < promo.minOrder) {
    return 0;
  }

  return promo.type === "percent"
    ? Math.min(subtotal, Math.round(subtotal * promo.value / 100))
    : Math.min(subtotal, Math.round(promo.value));
}

function calculateTotal() {
  const ticketTotal = booking.seats.reduce((total, seat) => {
    return total + ticketPrice(seatTypeOf(seat));
  }, 0);

  const comboTotal = booking.quantities.reduce(
    (total, quantity, index) => {
      return total + quantity * (combos[index]?.price || 0);
    },
    0
  );

  const subtotal = ticketTotal + comboTotal;
  const fee = booking.seats.length ? SERVICE_FEE : 0;
  const discount = promoDiscount(booking.coupon, subtotal);

  return {
    ticketTotal,
    comboTotal,
    subtotal,
    fee,
    discount,
    total: Math.max(0, subtotal + fee - discount)
  };
}

/* =========================
   ẢNH THAY THẾ KHI THIẾU FILE
========================= */

document.addEventListener(
  "error",
  (event) => {
    const image = event.target;

    if (!(image instanceof HTMLImageElement)) {
      return;
    }

    if (image.dataset.fallback === "true") {
      return;
    }

    image.dataset.fallback = "true";

    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg"
           width="400" height="600">
        <defs>
          <linearGradient id="g" x2="1" y2="1">
            <stop stop-color="#6b2f4d"/>
            <stop offset="1" stop-color="#b0709a"/>
          </linearGradient>
        </defs>

        <rect width="400" height="600" fill="url(#g)"/>

        <text x="200" y="265" text-anchor="middle"
              fill="#fbe3f1" font-size="42"
              font-family="Arial">
          PTT
        </text>

        <text x="200" y="320" text-anchor="middle"
              fill="#ffffff" font-size="35"
              font-family="Arial">
          CINEMA
        </text>

        <text x="200" y="385" text-anchor="middle"
              fill="#fbe3f1" font-size="16"
              font-family="Arial">
          Thêm poster vào thư mục assets
        </text>
      </svg>
    `;

    image.src =
      "data:image/svg+xml;charset=UTF-8," +
      encodeURIComponent(svg);
  },
  true
);

/* =========================
   THÀNH PHẦN DÙNG CHUNG
========================= */

function movieCard(movie) {
  return `
    <a class="movie-card" href="#detail/${movie.id}">
      <img
        src="assets/${escapeHTML(movie.image)}"
        alt="Poster ${escapeHTML(movie.title)}"
        loading="lazy"
      >

      <div>
        <h3>${escapeHTML(movie.title)}</h3>

        <p>${escapeHTML(movie.genre)}</p>

        <span class="duration">
          ◷ &nbsp; ${movie.duration} phút
        </span>
      </div>
    </a>
  `;
}

function cinemaSelect(value = booking.cinema) {
  return `
    <select name="cinema" aria-label="Chọn rạp">
      ${cinemas.map((cinema) => `
        <option
          value="${escapeHTML(cinema)}"
          ${cinema === value ? "selected" : ""}
        >
          ${escapeHTML(cinema)}
        </option>
      `).join("")}
    </select>
  `;
}

const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

function dayLabel(date) {
  const [year, month, day] = date.split("-").map(Number);
  const weekday = new Date(year, month - 1, day).getDay();

  return `${day}/${month} - ${WEEKDAYS[weekday]}`;
}

/* Suất chiếu của một rạp (và tuỳ chọn phim / ngày) */
function isFutureShowtime(item) {
  const [y, m, d] = item.date.split("-").map(Number);
  const [h, min] = item.time.split(":").map(Number);
  return new Date(y, m - 1, d, h, min) > new Date();
}

function findShowtimes({ movieId, date } = {}) {
  return showtimes.filter((item) => {
    return isFutureShowtime(item)
      && item.cinema === booking.cinema
      && (movieId === undefined || item.movieId === Number(movieId))
      && (date === undefined || item.date === date);
  });
}

/* Chọn ngày hợp lệ: ngày gần nhất sắp tới, nếu không có thì ngày cuối */
function ensureBookingDate(movieId) {
  const dates = [...new Set(
    findShowtimes({ movieId }).map((item) => item.date)
  )].sort();

  if (dates.length && !dates.includes(booking.date)) {
    const today = new Date().toISOString().slice(0, 10);

    booking.date = dates.find((d) => d >= today)
      || dates[dates.length - 1];

    saveBooking();
  }

  return dates;
}

function bookingHeader(step) {
  const movie = currentMovie();

  return `
    <p class="breadcrumb">
      <a href="#home">Trang chủ</a>
      &gt; ${escapeHTML(movie.title)}
      &gt; ${escapeHTML(booking.cinema)}
    </p>

    <div class="booking-movie">
      <img
        src="assets/${escapeHTML(movie.image)}"
        alt="${escapeHTML(movie.title)}"
      >

      <div>
        <h3>${escapeHTML(movie.title)}</h3>

        <p>
          ${escapeHTML(booking.cinema)} - ${booking.format || "2D"}
        </p>

        <p>
          ${booking.time} -
          ${booking.date.split("-").reverse().join("/")}
        </p>
      </div>
    </div>

    ${renderBookingSteps(step)}
  `;
}
function renderBookingSteps(currentStep) {
  const steps = [
    { number: 1, label: "Chọn ghế" },
    { number: 2, label: "Bắp nước" },
    { number: 3, label: "Thanh toán" },
    { number: 4, label: "Thông tin vé" }
  ];

  return `
    <nav class="booking-steps" aria-label="Các bước đặt vé">
      ${steps.map((item, index) => {
        const completed = item.number < currentStep;
        const active = item.number === currentStep;

        const disabled =
          item.number === 4 || currentStep === 4;

        return `
          ${index > 0
            ? `
              <span
                class="booking-connector"
                aria-hidden="true"
              ></span>
            `
            : ""
          }

          <button
            type="button"

            class="booking-step
              ${completed ? "completed" : ""}
              ${active ? "active" : ""}"

            data-booking-step="${item.number}"

            ${active ? 'aria-current="step"' : ""}
            ${disabled ? "disabled" : ""}
          >
            <span class="step-number" aria-hidden="true">
              ${completed
                ? `
                  <svg viewBox="0 0 24 24" fill="none">
                    <path
                      d="M5 12 L10 17 L20 5"
                      stroke="currentColor"
                      stroke-width="2.7"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </svg>
                `
                : item.number
              }
            </span>

            <span class="step-label">
              ${item.label}
            </span>
          </button>
        `;
      }).join("")}
    </nav>
  `;
}
function orderSummary(nextRoute, nextLabel) {
  const total = calculateTotal();

  return `
    <aside class="card summary">
      <h3>Ghế đã chọn: ${booking.seats.length}</h3>

      <div class="seat-tags">
        ${booking.seats.length
          ? booking.seats.map((seat) => `
              <button
                class="seat-tag"
                data-action="seat"
                data-seat="${escapeHTML(seat)}"
                aria-label="Bỏ ghế ${escapeHTML(seat)}"
              >
                ${escapeHTML(seat)} ×
              </button>
            `).join("")
          : '<span class="muted">Bạn chưa chọn ghế</span>'
        }
      </div>

      <hr>

      <p>
        <span>Vé × ${booking.seats.length}</span>
        <b>${money(total.ticketTotal)}</b>
      </p>

      ${booking.quantities.map((quantity, index) => {
        if (!quantity || !combos[index]) {
          return "";
        }

        return `
          <p class="small">
            <span>${escapeHTML(combos[index].name)} × ${quantity}</span>
            <b>${money(quantity * combos[index].price)}</b>
          </p>
        `;
      }).join("")}

      <hr>

      <p class="total">
        <span>Tạm tính</span>
        <span>${money(total.subtotal)}</span>
      </p>

      <button
        class="primary full"
        data-action="next"
        data-route="${nextRoute}"
      >
        ${nextLabel} ❯
      </button>
    </aside>
  `;
}

function ticketIcon() {
  return `
    <svg
      class="ticket-icon"
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      stroke-width="3.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <g transform="rotate(-45 32 32)">
        <!-- Vé phía sau -->
        <path
          d="M20 18
             V12 H56 V22
             C50 22 50 32 56 32
             V42 H48"
        />

        <!-- Vé phía trước -->
        <path
          d="M8 20 H46 V30
             C40 30 40 40 46 40
             V50 H8 V40
             C14 40 14 30 8 30
             Z"
        />

        <!-- Đường xé vé -->
        <path
          d="M34 25 V45"
          stroke-dasharray="2 5"
        />
      </g>
    </svg>
  `;
}

function renderHome() {
  /* Phim nổi bật = doanh thu cao nhất trong MySQL */
  const banners = (featured.length ? featured : movies.slice(0, 3))
    .map((movie) => ({
      title: escapeHTML(movie.title),
      genre: escapeHTML(movie.genre || ""),
      description: escapeHTML(movie.description || ""),
      image: movie.image,
      movieId: movie.id
    }));

  if (!banners.length) {
    app.innerHTML = `<div class="white-card empty">Chưa có phim.</div>`;
    return;
  }

  if (heroIndex >= banners.length) {
    heroIndex = 0;
  }

  const banner = banners[heroIndex];

  app.innerHTML = `
    <section class="hero">
      <div
        class="hero-bg"
        style="background-image: url('assets/${escapeHTML(banner.image)}')"
      ></div>

      <div class="hero-content">
        <div class="hero-eyebrow">
          Phim nổi bật - Doanh thu cao nhất
        </div>

        <h1>${banner.title}</h1>

        <p class="hero-genre">${banner.genre}</p>

        <p>${banner.description}</p>

        <button
          class="hero-button"
          data-action="detail"
          data-id="${banner.movieId}"
        >
          ${ticketIcon()}
          <span>Đặt vé</span>
          <span aria-hidden="true">❯</span>
        </button>
      </div>

      <img
        class="hero-poster"
        src="assets/${escapeHTML(banner.image)}"
        alt="Poster ${banner.title}"
      >

      <div class="hero-dots">
        ${banners.map((_, index) => `
          <button
            class="hero-dot ${
              index === heroIndex ? "active" : ""
            }"
            data-action="banner"
            data-index="${index}"
            aria-label="Chuyển đến banner ${index + 1}"
            aria-pressed="${index === heroIndex}"
          ></button>
        `).join("")}
      </div>
    </section>

    <section class="quick-links" aria-label="Truy cập nhanh">
      <!-- MỤC 1: TÌM PHIM -->
<a href="#movies">
  <svg
    class="cinema-icon"
    viewBox="0 0 100 90"
    fill="none"
    stroke="currentColor"
    stroke-width="3"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path
      d="M5 22 V5 Q50 12 95 5 V22
         M5 29 V48 Q50 41 95 48 V29"
    />

    <path
      d="M11 12 Q50 18 89 12
         V41 Q50 35 11 41 Z"
    />

    <path
      d="M15 65 V61 Q15 55 21 55
         H27 Q33 55 33 61 V65
         M33 61 Q33 55 39 55
         H45 Q51 55 51 61 V65
         M51 61 Q51 55 57 55
         H63 Q69 55 69 61 V65
         M69 61 Q69 55 75 55
         H81 Q87 55 87 61 V65"
    />

    <path
      d="M6 79 V71 Q6 65 12 65
         H18 Q24 65 24 71 V79
         M24 71 Q24 65 30 65
         H36 Q42 65 42 71 V79
         M42 71 Q42 65 48 65
         H54 Q60 65 60 71 V79
         M60 71 Q60 65 66 65
         H72 Q78 65 78 71 V79
         M78 71 Q78 65 84 65
         H90 Q96 65 96 71 V79"
    />

    <path d="M3 79 H97 V85 H3 Z" />
  </svg>

  <span>Tìm phim</span>
</a>

<!-- MỤC 2: XEM LỊCH CHIẾU -->
<a href="#schedule">
  <svg
    class="calendar-icon"
    viewBox="0 0 64 64"
    fill="none"
    stroke="currentColor"
    stroke-width="3"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <rect
      x="8"
      y="12"
      width="48"
      height="44"
      rx="5"
    />

    <path d="M8 25 H56 M20 7 V17 M44 7 V17" />

    <g fill="currentColor" stroke="none">
      <rect x="17" y="32" width="6" height="6" rx="1" />
      <rect x="29" y="32" width="6" height="6" rx="1" />
      <rect x="41" y="32" width="6" height="6" rx="1" />

      <rect x="17" y="43" width="6" height="6" rx="1" />
      <rect x="29" y="43" width="6" height="6" rx="1" />
      <rect x="41" y="43" width="6" height="6" rx="1" />
    </g>
  </svg>

  <span>Xem lịch<br>chiếu</span>
</a>


      <a href="#movies">
  ${ticketIcon()}
  <span>Đặt vé</span>
</a>

     <a href="#combo-list">
  <svg
    class="combo-icon"
    viewBox="0 0 100 100"
    aria-hidden="true"
  >
    <defs>
      <mask
        id="ptt-popcorn-mask"
        maskUnits="userSpaceOnUse"
        x="0"
        y="0"
        width="100"
        height="100"
      >
        <!-- Hộp bắp -->
        <path d="M7 31 H70 L61 94 H16 Z" fill="white" />

        <!-- Các sọc trên hộp -->
        <g stroke="black" stroke-width="2">
          <path d="M18 31 L25 94" />
          <path d="M30 31 L33 94" />
          <path d="M42 31 V94" />
          <path d="M54 31 L51 94" />
          <path d="M65 31 L59 94" />
        </g>

        <!-- Vòng tròn giữa hộp -->
        <circle cx="38" cy="64" r="15" fill="black" />
        <circle cx="38" cy="64" r="13" fill="white" />
      </mask>
    </defs>

    <g fill="currentColor">
      <!-- Bắp rang -->
      <path
        d="M7 28
           C1 20 7 13 14 15
           C12 7 22 3 28 8
           C31 1 42 1 46 7
           C53 1 62 5 62 12
           C71 10 77 20 70 28 Z"
      />

      <!-- Hộp bắp -->
      <rect
        width="100"
        height="100"
        mask="url(#ptt-popcorn-mask)"
      />

      <!-- Ống hút -->
      <path d="M72 43 L79 24 L91 19 L94 25 L84 29 L79 43 Z" />

      <!-- Ly nước -->
      <g
        stroke="var(--pink, #fbe3f1)"
        stroke-width="2"
        stroke-linejoin="round"
      >
        <path d="M60 50 H96 L91 94 H65 Z" />

        <path
          d="M62 43 H94
             Q96 43 96 45
             V49 H60 V45
             Q60 43 62 43 Z"
        />

        <path d="M58 49 H98 V55 H58 Z" />
      </g>
    </g>
  </svg>

  <span>Combo<br>bắp nước</span>
</a>
    </section>

   <h2 class="section-title now-showing-title">
  <svg class="now-showing-icon" viewBox="0 0 64 64" fill="none"
    stroke="currentColor" stroke-width="3.5" stroke-linecap="round"
    stroke-linejoin="round" aria-hidden="true">
    <rect x="8" y="12" width="48" height="40" rx="5"/>
    <path d="M18 12 V52 M46 12 V52 M8 24 H18 M8 32 H18 M8 40 H18
             M46 24 H56 M46 32 H56 M46 40 H56"/>
    <path d="M28 25 L38 32 L28 39 Z" fill="currentColor"/>
  </svg>

  <span>Phim đang chiếu</span>
</h2>

    <section class="home-movies">
      ${movies.slice(0, 3).map(movieCard).join("")}
    </section>
  `;
}

/* =========================
   DANH SÁCH PHIM VÀ BỘ LỌC
========================= */

function renderMovies() {
  const genres = [
    "Hành động",
    "Tình cảm",
    "Hoạt hình",
    "Kinh dị"
  ];

  let result = movies.filter((movie) => {
    const content =
      (movie.title + " " + movie.genre).toLocaleLowerCase("vi");

    const matchesQuery =
      content.includes(searchQuery.toLocaleLowerCase("vi"));

    const matchesGenre =
      selectedGenres.length === 0 ||
      selectedGenres.some((genre) => {
        return movie.genre
          .toLocaleLowerCase("vi")
          .includes(genre.toLocaleLowerCase("vi"));
      });

    const matchesLanguage =
      !selectedLanguage ||
      selectedLanguage === "Phụ đề" ||
      movie.genre.includes("Hoạt hình");

    return matchesQuery && matchesGenre && matchesLanguage;
  });

  result.sort((first, second) => {
    if (sortOrder === "name") {
      return first.title.localeCompare(second.title, "vi");
    }

    return second.release.localeCompare(first.release);
  });

  app.innerHTML = `
    <div class="two-columns">
      <aside class="filters">
        <h2>Bộ lọc</h2>

        <form id="filter-form" class="card">
          <h3>Thể loại</h3>

          <div class="checkbox-list">
            ${genres.map((genre) => `
              <label>
                <input
                  type="checkbox"
                  name="genre"
                  value="${genre}"
                  ${selectedGenres.includes(genre)
                    ? "checked"
                    : ""}
                >
                ${genre}
              </label>
            `).join("")}
          </div>

          <h3>Ngôn ngữ</h3>

          <select name="language" aria-label="Ngôn ngữ">
            <option value="">Tất cả</option>

            <option
              ${selectedLanguage === "Phụ đề"
                ? "selected"
                : ""}
            >
              Phụ đề
            </option>

            <option
              ${selectedLanguage === "Lồng tiếng"
                ? "selected"
                : ""}
            >
              Lồng tiếng
            </option>
          </select>

          <button class="primary full" type="submit">
            Áp dụng
          </button>

          <button
            class="outline full"
            type="button"
            data-action="reset-filter"
          >
            Xóa bộ lọc
          </button>
        </form>
      </aside>

      <section>
        <div class="between">
          <h1>Phim đang chiếu và sắp chiếu</h1>

          <select id="sort-order" aria-label="Sắp xếp phim">
            <option value="newest">Mới nhất</option>

            <option
              value="name"
              ${sortOrder === "name" ? "selected" : ""}
            >
              Tên A–Z
            </option>
          </select>
        </div>

        <p class="muted">
          ${result.length} phim

          ${searchQuery
            ? "- Kết quả cho “" +
              escapeHTML(searchQuery) +
              "”"
            : ""}
        </p>

        <div class="movies-grid">
          ${result.length
            ? result.map(movieCard).join("")
            : `
              <div class="empty">
                Không tìm thấy phim phù hợp.
              </div>
            `
          }
        </div>
      </section>
    </div>
  `;
}

function renderAgeBadge(movie) {
  const rating = String(
    movie.ageRating || movie.age_rating || ""
  )
    .trim()
    .toUpperCase();

  const allowedRatings = ["P", "T13", "T16", "T18"];

  if (!allowedRatings.includes(rating)) {
    return `
      <span class="rating">
        Chưa phân loại
      </span>
    `;
  }

  return `
    <span class="rating rating-${rating.toLowerCase()}">
      ${rating}
    </span>
  `;
}

function renderDetail(id) {
  const movie =
    movies.find((item) => item.id === Number(id)) ||
    movies[0];

  const dates = ensureBookingDate(movie.id);
  const dayShowtimes = findShowtimes({
    movieId: movie.id,
    date: booking.date
  });

  app.innerHTML = `
    <p class="breadcrumb">
      <a href="#home">Trang chủ</a>
      &gt; ${escapeHTML(movie.title)}
    </p>

    <section class="movie-detail">
      <img
        class="detail-poster"
        src="assets/${escapeHTML(movie.image)}"
        alt="${escapeHTML(movie.title)}"
      >

      <div>
        <h1>${escapeHTML(movie.title)}</h1>

        <p>
         ${renderAgeBadge(movie)}
          &nbsp; ${movie.rating != null
            ? `★ ${movie.rating}/5 (${movie.reviewCount} đánh giá)`
            : "Chưa có đánh giá"}
        </p>

        <p>${escapeHTML(movie.description)}</p>

        <div class="facts">
          <b>Đạo diễn:</b>
          <span>
            ${escapeHTML(movie.director || "Đang cập nhật")}
          </span>

          <b>Thể loại:</b>
          <span>${escapeHTML(movie.genre)}</span>

          <b>Thời lượng:</b>
          <span>${movie.duration} phút</span>

          <b>Ngôn ngữ:</b>
          <span>${escapeHTML(movie.language || "Đang cập nhật")}</span>

          <b>Diễn viên:</b>
          <span>${escapeHTML(movie.actors || "Đang cập nhật")}</span>

          <b>Ngày khởi chiếu:</b>
          <span>
            ${movie.release.split("-").reverse().join("/")}
          </span>
        </div>
      </div>
    </section>

    <div class="between">
      <h2>Lịch chiếu</h2>
      ${cinemaSelect()}
    </div>

    <div class="date-list">
      ${dates.length ? dates.map((date) => `
        <button
          class="${booking.date === date ? "selected" : ""}"
          data-action="date"
          data-date="${date}"
        >
          ${dayLabel(date)}
        </button>
      `).join("") : `
        <span class="muted">Chưa có suất chiếu tại rạp này.</span>
      `}
    </div>

    <div class="card schedule-card">
      <h3>${escapeHTML(booking.cinema)}</h3>

      <div class="showtimes">
        ${dayShowtimes.length ? dayShowtimes.map((item) => `
          <button
            class="showtime"
            data-action="book"
            data-id="${movie.id}"
            data-time="${item.time}" data-showtime-id="${item.id}"
          >
            ${item.time}
            <small>${item.free} ghế trống - ${item.format}</small>
          </button>
        `).join("") : `
          <span class="muted">Không có suất chiếu trong ngày này.</span>
        `}
      </div>
    </div>
  `;
}

/* =========================
   TRANG LỊCH CHIẾU
========================= */

function renderSchedule() {
  const cinemaDates = [...new Set(
    findShowtimes().map((item) => item.date)
  )].sort();

  if (cinemaDates.length && !cinemaDates.includes(booking.date)) {
    const today = new Date().toISOString().slice(0, 10);

    booking.date = cinemaDates.find((d) => d >= today)
      || cinemaDates[cinemaDates.length - 1];

    saveBooking();
  }

  const items = movies
    .map((movie) => ({
      movie,
      times: findShowtimes({ movieId: movie.id, date: booking.date })
    }))
    .filter((entry) => entry.times.length);

  app.innerHTML = `
    <h1>Lịch chiếu</h1>

    <div class="toolbar">
      ${cinemaSelect()}

      <input
        id="schedule-date"
        type="date"
        value="${booking.date}"
        aria-label="Ngày chiếu"
      >
    </div>

    <div class="date-list">
      ${cinemaDates.map((date) => `
        <button
          class="${booking.date === date ? "selected" : ""}"
          data-action="date"
          data-date="${date}"
        >
          ${dayLabel(date)}
        </button>
      `).join("")}
    </div>

    <div class="stack">
      ${items.length ? items.map(({ movie, times }) => `
        <article class="white-card schedule-movie">
          <img
            src="assets/${escapeHTML(movie.image)}"
            alt="${escapeHTML(movie.title)}"
          >

          <div>
            <h3>${escapeHTML(movie.title)}</h3>

            <p>
              ${escapeHTML(movie.genre)} -
              ${movie.duration} phút
            </p>

            <div class="showtimes">
              ${times.map((item) => `
                <button
                  class="outline"
                  data-action="book"
                  data-id="${movie.id}"
                  data-time="${item.time}" data-showtime-id="${item.id}"
                >
                  ${item.time}
                  <small>${item.format} - ${item.free} ghế trống</small>
                </button>
              `).join("")}
            </div>
          </div>
        </article>
      `).join("") : `
        <div class="white-card empty">
          Không có suất chiếu nào vào ngày này tại rạp đã chọn.
        </div>
      `}
    </div>
  `;
}

/* =========================
   CHỌN GHẾ
========================= */

function renderSeatMap(staffMode = false) {
  if (!seatMap || seatMap.showtimeId !== booking.showtimeId) {
    return `
      <p class="muted">
        ${booking.showtimeId
          ? "Đang tải sơ đồ ghế từ hệ thống..."
          : "Vui lòng chọn suất chiếu để xem sơ đồ ghế."}
      </p>
    `;
  }

  const rows = [...new Set(seatMap.seats.map((seat) => seat.row))]
    .sort();

  const columns = Math.max(
    1,
    ...seatMap.seats.map((seat) => seat.number)
  );

  return `
    <div class="screen">MÀN HÌNH</div>

    <div class="seat-map">
      ${rows.map((row) => `
        <div
          class="seat-row"
          style="grid-template-columns:
            22px repeat(${columns}, minmax(24px, 1fr)) 22px"
        >
          <b>${escapeHTML(row)}</b>

          ${Array.from({ length: columns }, (_, index) => {
            const number = index + 1;
            const item = seatMap.seats.find((entry) => {
              return entry.row === row && entry.number === number;
            });

            if (!item) {
              return "<span></span>";
            }

            const seat = row + number;
            const isHeld = item.status === "Đang giữ";
            const isSold =
              item.status === "Đã bán" || item.status === "Đã khóa";
            const isSelected = booking.seats.includes(seat);

            const classes = [
              "seat",
              item.type === "VIP" ? "vip" : "",
              item.type === "Đôi" ? "couple" : "",
              isHeld ? "held" : "",
              isSold ? "sold" : "",
              isSelected ? "selected" : ""
            ].join(" ");

            return `
              <button
                class="${classes}"
                data-action="${staffMode
                  ? "inspect-seat"
                  : "seat"}"
                data-seat="${escapeHTML(seat)}"
                aria-label="Ghế ${escapeHTML(seat)}"
                aria-pressed="${isSelected}"
                ${!staffMode && (isHeld || isSold)
                  ? "disabled"
                  : ""}
              >
                ${number}
              </button>
            `;
          }).join("")}

          <b>${escapeHTML(row)}</b>
        </div>
      `).join("")}
    </div>
  `;
}

/* Tìm suất chiếu đang chọn và tải sơ đồ ghế từ MySQL */
function resolveShowtime() {
  const found = showtimes.find((item) => {
    return isFutureShowtime(item)
      && (!booking.showtimeId || item.id === booking.showtimeId)
      && item.cinema === booking.cinema
      && item.movieId === booking.movieId
      && item.date === booking.date
      && item.time === booking.time;
  });

  if (found) {
    booking.showtimeId = found.id;
    booking.format = found.format;
    saveBooking();
  }

  return found;
}

async function loadSeatMap() {
  const id = booking.showtimeId;

  if (
    !id ||
    seatMapLoading === id ||
    (seatMap && seatMap.showtimeId === id)
  ) {
    return;
  }

  seatMapLoading = id;

  try {
    const response = await fetch(`/api/showtimes/${id}/seats`, {
      credentials: "same-origin",
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("Không tải được sơ đồ ghế từ MySQL.");
    }

    const map = await response.json();
    if (id !== booking.showtimeId) return;
    seatMap = map;

    if (["#seats", "#checkout"].includes(location.hash)) {
      render();
    }
  } catch (error) {
    showToast(error.message);
  } finally {
    if (seatMapLoading === id) seatMapLoading = null;
  }
}

function renderSeats() {
  resolveShowtime();
  loadSeatMap();

  const priceOf = (type) => money(ticketPrice(type));

  app.innerHTML = `
    ${bookingHeader(1)}

    <div class="booking-layout">
      <section>
        <div class="seat-legend">
          <span><i class="swatch"></i>Ghế cơ bản</span>
          <span><i class="swatch vip"></i>Ghế VIP</span>
          <span><i class="swatch chosen"></i>Đã chọn</span>
          <span><i class="swatch couple"></i>Ghế đôi</span>
          <span><i class="swatch held"></i>Đang giữ</span>
        </div>

        ${renderSeatMap()}

        <div class="price-chips">
          <div class="price-chip">
            <span>Ghế thường</span><b>${priceOf("Thường")}</b>
          </div>
          <div class="price-chip">
            <span>Ghế VIP</span><b>${priceOf("VIP")}</b>
          </div>
          <div class="price-chip">
            <span>Ghế đôi</span><b>${priceOf("Đôi")}</b>
          </div>
          <div class="price-chip note">
            <span>Tối đa</span><b>8 ghế / đơn</b>
          </div>
        </div>
      </section>

      ${orderSummary("combos", "Tiếp tục - Bắp nước")}
    </div>
  `;
}

/* =========================
   COMBO BẮP NƯỚC
========================= */

function renderCombos() {
  app.innerHTML = `
    ${bookingHeader(2)}

    <div class="booking-layout">
      <section>
        <h2>Tất cả combo</h2>

        <div class="combo-grid">
          ${combos.map((combo, index) => `
            <article class="combo-card">
              <div class="combo-art" aria-hidden="true">
                ${combo.icon}
              </div>

              <h3>${combo.name}</h3>

              <p>${combo.description}</p>

              <strong>${money(combo.price)}</strong>

              <div class="quantity">
                <button
                  data-action="quantity"
                  data-index="${index}"
                  data-change="-1"
                  aria-label="Giảm ${combo.name}"
                  ${booking.quantities[index] === 0
                    ? "disabled"
                    : ""}
                >
                  −
                </button>

                <output>${booking.quantities[index]}</output>

                <button
                  data-action="quantity"
                  data-index="${index}"
                  data-change="1"
                  aria-label="Tăng ${combo.name}"
                >
                  +
                </button>
              </div>
            </article>
          `).join("")}
        </div>

        <p style="margin-top: 25px">
          <a href="#seats">‹ Quay lại chọn ghế</a>
        </p>
      </section>

      ${orderSummary("checkout", "Tiếp tục - Thanh toán")}
    </div>
  `;
}

/* Trang xem tất cả combo (dữ liệu từ SQL, không nằm trong luồng đặt vé) */
function renderComboList() {
  app.innerHTML = `
    <section>
      <h2>Tất cả combo</h2>

      <div class="combo-grid">
        ${combos.length
          ? combos.map((combo) => `
            <article class="combo-card">
              <div class="combo-art" aria-hidden="true">${combo.icon}</div>
              <h3>${escapeHTML(combo.name)}</h3>
              <p>${escapeHTML(combo.description)}</p>
              <strong>${money(combo.price)}</strong>
            </article>
          `).join("")
          : '<p class="muted">Chưa có combo.</p>'}
      </div>
    </section>
  `;
}

/* =========================
   THANH TOÁN MÔ PHỎNG
========================= */

function renderCheckout() {
  if (booking.seats.length === 0) {
    navigate("seats");
    return;
  }

  resolveShowtime();
  loadSeatMap();
  const total = calculateTotal();

  app.innerHTML = `
    ${bookingHeader(3)}

    <div class="booking-layout">
      <section class="stack">
        <div class="card promo-card">
          <h2>Ưu đãi</h2>

          <div class="promo-list">
            ${promotions.length ? promotions.map((promo) => `
              <button
                type="button"
                class="promo-tile ${booking.coupon === promo.code ? "selected" : ""}"
                data-action="coupon"
                data-code="${escapeHTML(promo.code)}"
              >
                <strong>${escapeHTML(promo.code)}</strong>
                <span class="promo-value">
                  Giảm ${promo.type === "percent"
                    ? promo.value + "%"
                    : money(promo.value)}
                </span>
                <small>Đơn từ ${money(promo.minOrder)}</small>
                <small>HSD: ${promo.endDate.split("-").reverse().join("/")}</small>
              </button>
            `).join("") : `
              <span class="muted">Hiện chưa có mã giảm giá.</span>
            `}
          </div>

        </div>

        <div class="card checkout-card">
          <form id="checkout-form">
            <h3>Phương thức thanh toán dự kiến</h3>
            <p>Đơn giữ ghế tối đa 10 phút và chờ xác nhận thanh toán.</p>
            <label class="field">Phương thức
              <select name="method">
                <option>QR</option>
                <option>Ví điện tử</option>
                <option>Thẻ ngân hàng</option>
              </select>
            </label>

            <label
              class="row small"
              style="margin: 25px 0"
            >
              <input type="checkbox" required>

              Tôi đã kiểm tra thông tin và đồng ý
              với điều kiện đặt vé.
            </label>

            <button class="primary full" type="submit">
              Đặt vé - ${money(total.total)}
            </button>
          </form>
        </div>

        <a href="#combos">‹ Quay lại bắp nước</a>
      </section>

      <aside class="card summary">
        <h2>Tổng thanh toán</h2>

        <h3>${escapeHTML(currentMovie().title)}</h3>

        <p>
          ${escapeHTML(booking.seats.join(", "))} - ${booking.time}
        </p>

        <hr>

        <p>
          <span>Vé</span>
          <b>${money(total.ticketTotal)}</b>
        </p>

        <p>
          <span>Bắp nước</span>
          <b>${money(total.comboTotal)}</b>
        </p>

        <p>
          <span>Phí tiện ích</span>
          <b>${money(total.fee)}</b>
        </p>

        <p>
          <span>Ưu đãi</span>
          <b>−${money(total.discount)}</b>
        </p>

        <hr>

        <p class="total">
          <span>Tổng</span>
          <span>${money(total.total)}</span>
        </p>
      </aside>
    </div>
  `;
}

/* =========================
   THÔNG TIN VÉ VÀ LỊCH SỬ
========================= */

function renderTicket(id) {
  if (!profile) {
    pendingRoute = "ticket/" + id;
    navigate("login");
    return;
  }
  if (profile.role === "customer" && (ordersOwner !== profile.id || ordersError)) {
    app.innerHTML = ordersMessage();
    return;
  }
  const order = orders.find((item) => item.id === id);

  if (!order) {
    app.innerHTML = `
      <div class="empty">
        <h1>Không tìm thấy vé</h1>
        <a href="#movies">Tìm phim và đặt vé →</a>
      </div>
    `;

    return;
  }

  app.innerHTML = `
    <section class="card ticket">
      <div class="ticket-success">
        ${order.status === "Đã thanh toán" ? "✓" : "•"}
      </div>

      <h1 style="text-align: center">
        ${order.status === "Đã thanh toán" ? "Vé điện tử" : "Chi tiết đơn đặt vé"}
      </h1>

      <hr>

      <h2>${escapeHTML(order.movieTitle)}</h2>

      <p>
        ${escapeHTML(order.cinema)}
        - ${escapeHTML(order.room)} - ${escapeHTML(order.format)}
      </p>

      <p>
        ${order.time} -
        ${order.date.split("-").reverse().join("/")}
      </p>

      <p>Ghế: <b>${escapeHTML(order.seats.join(", "))}</b></p>

      <p>Mã đơn: <b>${escapeHTML(order.id)}</b></p>

      <p>
        Người nhận:
        ${escapeHTML(order.customer.name)}
      </p>

      <p>Email: ${escapeHTML(order.customer.email)}</p>

      <p>Trạng thái: <b>${order.status}</b></p>

      ${order.status === "Chờ thanh toán" ? `<p>Giữ ghế đến ${escapeHTML(order.holdUntil)}.</p>` : ""}
      ${order.refundStatus ? `<p>Hoàn tiền: ${escapeHTML(order.refundStatus)}</p>` : ""}
      ${order.tickets.map(ticket => `
        <p>Ghế ${escapeHTML(ticket.seat)} · ${escapeHTML(ticket.code)}</p>
        <img width="150" height="150" src="/api/tickets/${encodeURIComponent(ticket.code)}/qr"
             alt="QR vé ghế ${escapeHTML(ticket.seat)}">
      `).join("")}

      <hr>

      <div class="between">
        <b>Tổng thanh toán</b>
        <b>${money(order.total)}</b>
      </div>

      <button
        class="primary full"
        style="margin-top: 25px"
        data-action="print"
      >
        In / Lưu vé PDF
      </button>

      <p class="auth-bottom">
        <a href="#history">Xem lịch sử đặt vé</a>
      </p>
    </section>
  `;
}

function ordersTable(items) {
  return `
    <div class="table-wrapper">
      <table>
        <thead>
          <tr>
            <th>Mã đơn</th>
            <th>Phim / Suất</th>
            <th>Ghế</th>
            <th>Tổng tiền</th>
            <th>Trạng thái</th>
            <th>Thao tác</th>
          </tr>
        </thead>

        <tbody>
          ${items.length
            ? items.map((order) => `
                <tr>
                  <td>${order.id}</td>

                  <td>
                    ${escapeHTML(order.movieTitle)}
                    <br>
                    <small>
                      ${order.time} - ${order.date}
                    </small>
                  </td>

                  <td>${escapeHTML(order.seats.join(", "))}</td>

                  <td>${money(order.total)}</td>

                  <td>
                    <span class="status">
                      ${order.status}
                    </span>
                  </td>

                  <td>
                    <button
                      data-action="ticket"
                      data-id="${order.id}"
                    >
                      Chi tiết
                    </button>

                    ${order.canCancel
                      ? `
                        <button
                          data-action="cancel-order"
                          data-id="${order.id}"
                        >
                          Hủy vé
                        </button>
                      `
                      : ""}
                    ${order.canReview ? `<button data-action="review" data-id="${order.movieId}">Đánh giá</button>` : ""}
                  </td>
                </tr>
              `).join("")
            : `
              <tr>
                <td colspan="6" class="empty">
                  Chưa có đơn đặt vé.
                </td>
              </tr>
            `}
        </tbody>
      </table>
    </div>
  `;
}

/* =========================
   ĐĂNG NHẬP VÀ ĐĂNG KÝ DEMO
========================= */

function renderAuth(register = false) {
  app.innerHTML = `
    <section class="auth-card">
      <h1>${register ? "Đăng ký" : "Đăng nhập"}</h1>

      <p class="small muted">
      </p>

      <form id="${register ? "register-form" : "login-form"}">
        ${register
          ? `
            <label class="field">
              Họ và tên
              <input name="name" required autocomplete="name">
            </label>
          `
          : ""}

        <label class="field">
          Email

          <input
            name="email"
            type="email"
            required
            autocomplete="email"
          >
        </label>

        ${register
          ? `
            <label class="field">
              Số điện thoại

              <input
                name="phone"
                type="tel"
                pattern="[+]?[0-9]{8,15}"
                required
              >
            </label>
          `
          : ""}

        <label class="field">
          Mật khẩu

          <input
            name="password"
            type="password"
            minlength="${register ? 8 : 1}" maxlength="256"
            required
            autocomplete="${
              register ? "new-password" : "current-password"
            }"
          >
        </label>

        ${register
          ? `
            <label class="field">
              Nhập lại mật khẩu

              <input
                name="confirm"
                type="password"
                minlength="8" maxlength="256"
                required
                autocomplete="new-password"
              >
            </label>

            <label class="row small">
              <input type="checkbox" required>
              Tôi đồng ý với điều khoản sử dụng
            </label>
          `
          : `
            <p style="text-align: right">
              <a href="#forgot">Quên mật khẩu</a>
            </p>
          `}

                <button class="primary full" type="submit">
          ${register ? "Đăng ký" : "Đăng nhập"}
        </button>

        ${register
          ? `
            <button
              class="outline full"
              type="button"
              data-action="cancel-register"
              style="margin-top: 10px"
            >
              Hủy
            </button>
          `
          : ""}
      </form>

      <p class="auth-bottom">
        ${register ? "Đã có tài khoản?" : "Chưa có tài khoản?"}

        <a href="#${register ? "login" : "register"}">
          <b>${register ? "Đăng nhập" : "Đăng ký"}</b>
        </a>
      </p>

      ${!register && SOCIAL_LOGIN_ENABLED
        ? `
          <div class="stack" style="margin-top: 25px">
            <button
  type="button"
  class="outline social-login-button"
  data-action="social" data-id="facebook"
>
  <svg
    class="social-login-icon"
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
  >
    <path
      d="M24 12.073C24 5.405 18.627 0 12 0
         S0 5.405 0 12.073C0 18.1 4.388 23.093
         10.125 24v-8.437H7.078v-3.49h3.047V9.413
         c0-3.026 1.792-4.697 4.533-4.697
         1.312 0 2.686.236 2.686.236v2.971h-1.513
         c-1.49 0-1.956.931-1.956 1.887v2.263h3.328
         l-.532 3.49h-2.796V24
         C19.612 23.093 24 18.1 24 12.073Z"
    />
  </svg>

  <span>Đăng nhập bằng Facebook</span>
</button>

<button
  type="button"
  class="outline social-login-button"
  data-action="social" data-id="google"
>
  <svg
    class="social-login-icon"
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
  >
    <path
      d="M21.6 12.23c0-.71-.06-1.39-.18-2.05
         H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02
         v2.51h3.24c1.89-1.74 2.98-4.3 2.98-7.36Z"
    />

    <path
      d="M12 22c2.7 0 4.96-.9 6.61-2.41
         l-3.24-2.51c-.9.6-2.04.96-3.37.96
         -2.6 0-4.8-1.76-5.59-4.12H3.07v2.59
         A10 10 0 0 0 12 22Z"
    />

    <path
      d="M6.41 13.92A6 6 0 0 1 6.1 12
         c0-.67.11-1.32.31-1.92V7.49H3.07
         A10 10 0 0 0 2 12c0 1.61.38 3.14 1.07 4.51Z"
    />

    <path
      d="M12 5.96c1.47 0 2.79.51 3.82 1.51
         l2.87-2.87A9.6 9.6 0 0 0 12 2
         a10 10 0 0 0-8.93 5.49l3.34 2.59
         C7.2 7.72 9.4 5.96 12 5.96Z"
    />
  </svg>

  <span>Đăng nhập bằng Google</span>
</button>
          </div>
        `
        : ""}
    </section>
  `;
}

function renderProfile(page = "profile") {
  if (!profile) {
    pendingRoute = page;
    navigate("login");
    return;
  }

  if (page === "history" && profile.role !== "customer") {
    navigate("profile");
    return;
  }

  app.innerHTML = `
    <div class="two-columns">
      <aside class="sidebar">
        <h2>${escapeHTML(profile.name)}</h2>

        <a
          class="${page === "profile" ? "active" : ""}"
          href="#profile"
        >
          Thông tin cá nhân
        </a>

        <a
          class="${page === "history" ? "active" : ""}"
          href="#history"
        >
          Lịch sử đặt vé
        </a>

        <button data-action="logout">Đăng xuất</button>
      </aside>

      <section>
        ${page === "history"
          ? `
            <h1>Lịch sử đặt vé</h1>
            ${ordersOwner === profile.id && !ordersError ? ordersTable(orders) : ordersMessage()}
          `
          : `
            <h1>Thông tin cá nhân</h1>

            <form id="profile-form" class="card">
              <div class="form-grid">
                <label class="field">
                  Họ tên

                  <input
                    name="name"
                    required
                    value="${escapeHTML(profile.name)}"
                  >
                </label>

                <label class="field">
                  Email

                  <input
                    name="email"
                    type="email"
                    required
                    readonly
                    value="${escapeHTML(profile.email)}"
                  >
                </label>

                <label class="field">
                  Số điện thoại

                  <input
                    name="phone"
                    type="tel"
                    value="${escapeHTML(profile.phone || "")}"
                  >
                </label>

                <label class="field">
                  Ngày sinh

                  <input
                    name="birthday"
                    type="date"
                    value="${escapeHTML(profile.birthday || "")}"
                  >
                </label>
              </div>

              <button class="primary" type="submit">
                Lưu thay đổi
              </button>
            </form>
            <form id="password-form" class="card stack" style="margin-top: 20px">
              <h2>Đổi mật khẩu</h2>
              <label class="field">Mật khẩu hiện tại
                <input name="currentPassword" type="password" maxlength="256" autocomplete="current-password" required>
              </label>
              <label class="field">Mật khẩu mới
                <input name="password" type="password" minlength="8" maxlength="256" autocomplete="new-password" required>
              </label>
              <label class="field">Nhập lại mật khẩu mới
                <input name="confirm" type="password" maxlength="256" autocomplete="new-password" required>
              </label>
              <button class="primary" type="submit">Đổi mật khẩu</button>
            </form>
          `}
      </section>
    </div>
  `;
}

/* =========================
   THÔNG BÁO
========================= */

function renderNotifications() {
  app.innerHTML = `
    <h1>Thông báo</h1>

    <div class="white-card">
      ${serverNotifications.map((item) => `
        <div class="notification-item">
          <h3>${escapeHTML(item.type)}</h3>
          <p>${escapeHTML(item.content)}</p>
          <small>${escapeHTML(item.createdAt)}</small>
        </div>
      `).join("")}

      ${ordersOwner === profile?.id && orders.length
        ? orders.map((order) => `
            <a
              class="notification-item"
              href="#ticket/${order.id}"
            >
              <h3>Đơn vé ${order.id}</h3>

              <p>${escapeHTML(order.movieTitle)}</p>

              <small>
                ${order.time} - ${order.date}
                - ${order.status}
              </small>
            </a>
          `).join("")
        : (serverNotifications.length
            ? ""
            : "<p>Bạn chưa có thông báo mới.</p>")}
    </div>
  `;
}

/* =========================
   QUẢN TRỊ CƠ BẢN
========================= */

function renderAdmin(page = "movies") {
  const validOrders = orders.filter((order) => {
    return order.status !== "Đã hủy";
  });

  const revenue = validOrders.reduce((sum, order) => {
    return sum + order.total;
  }, 0);

  let content = "";

  if (page === "orders") {
    content = `
      <h1>Đơn đặt vé</h1>
      ${ordersTable(orders)}
    `;
  } else if (page === "stats") {
    content = `
      <h1>Thống kê</h1>

      <div class="stats">
        <div class="card">
          Doanh thu mẫu
          <strong>${money(revenue)}</strong>
        </div>

        <div class="card">
          Tổng số đơn
          <strong>${orders.length}</strong>
        </div>

        <div class="card">
          Vé đã đặt
          <strong>
            ${validOrders.reduce((sum, order) => {
              return sum + order.seats.length;
            }, 0)}
          </strong>
        </div>
      </div>

      <div class="white-card">
        <h2>Phim bán chạy</h2>

        ${movies.map((movie) => {
          const count = validOrders
            .filter((order) => order.movieId === movie.id)
            .reduce((sum, order) => sum + order.seats.length, 0);

          return `
            <p class="between">
              <span>${escapeHTML(movie.title)}</span>
              <b>${count} vé</b>
            </p>
          `;
        }).join("")}
      </div>
    `;
  } else {
    content = `
      <div class="between">
        <h1>Quản lý phim</h1>

        <button class="primary" data-action="edit-movie">
          + Thêm phim
        </button>
      </div>

      <div class="toolbar">
        <input
          id="admin-search"
          placeholder="Tìm tên phim..."
          aria-label="Tìm phim trong bảng"
        >
      </div>

      <div class="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Poster</th>
              <th>Tên phim</th>
              <th>Thể loại</th>
              <th>Thời lượng</th>
              <th>Thao tác</th>
            </tr>
          </thead>

          <tbody>
            ${movies.map((movie) => `
              <tr>
                <td>
                  <img
                    src="assets/${escapeHTML(movie.image)}"
                    alt=""
                  >
                </td>

                <td>${escapeHTML(movie.title)}</td>
                <td>${escapeHTML(movie.genre)}</td>
                <td>${movie.duration} phút</td>

                <td>
                  <button
                    data-action="edit-movie"
                    data-id="${movie.id}"
                  >
                    Sửa
                  </button>

                  <button
                    data-action="delete-movie"
                    data-id="${movie.id}"
                  >
                    Xóa
                  </button>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  app.innerHTML = `
    <div class="two-columns">
      <aside class="sidebar">
        <h2>Admin</h2>

        <a
          class="${page === "movies" ? "active" : ""}"
          href="#admin/movies"
        >
          Quản lý phim
        </a>

        <a
          class="${page === "orders" ? "active" : ""}"
          href="#admin/orders"
        >
          Đơn đặt vé
        </a>

        <a
          class="${page === "stats" ? "active" : ""}"
          href="#admin/stats"
        >
          Thống kê
        </a>

        <a href="#home">← Trang khách hàng</a>
      </aside>

      <section>
        <p class="small muted">
          Khu vực demo, chưa có phân quyền máy chủ.
        </p>

        ${content}
      </section>
    </div>
  `;
}

function openMovieForm(id) {
  const movie = movies.find((item) => item.id === Number(id));

  openModal(`
    <h2>${movie ? "Sửa phim" : "Thêm phim"}</h2>

    <form id="movie-form" data-id="${movie?.id || ""}">
      <label class="field">
        Tên phim

        <input
          name="title"
          required
          value="${escapeHTML(movie?.title || "")}"
        >
      </label>

      <label class="field">
        Thể loại

        <input
          name="genre"
          required
          value="${escapeHTML(movie?.genre || "")}"
        >
      </label>

      <div class="form-grid">
        <label class="field">
          Thời lượng (phút)

          <input
            name="duration"
            type="number"
            min="1"
            max="600"
            required
            value="${movie?.duration || 90}"
          >
        </label>

        <label class="field">
          Ngày khởi chiếu

          <input
            name="release"
            type="date"
            required
            value="${movie?.release || "2026-11-13"}"
          >
        </label>
      </div>

      <label class="field">
        Tên ảnh trong thư mục assets

        <input
          name="image"
          required
          placeholder="vi-du.jpg"
          pattern="[a-zA-Z0-9_.-]+"
          value="${escapeHTML(movie?.image || "shaun.jpg")}"
        >
      </label>

      <label class="field">
        Nội dung phim

        <textarea
          name="description"
          rows="4"
          required
        >${escapeHTML(movie?.description || "")}</textarea>
      </label>

      <button class="primary" type="submit">
        Lưu phim
      </button>
    </form>
  `);
}

/* =========================
   MÀN HÌNH NHÂN VIÊN
========================= */

function renderStaff(page = "seats") {
  app.innerHTML = `
    <div class="two-columns">
      <aside class="sidebar">
        <h2>Nhân viên</h2>

        <a
          href="#staff/seats"
          class="${page === "seats" ? "active" : ""}"
        >
          Tình trạng ghế
        </a>

        <a
          href="#staff/check"
          class="${page === "check" ? "active" : ""}"
        >
          Soát vé
        </a>

        <a href="#home">← Trang khách hàng</a>
      </aside>

      <section>
        ${page === "check"
          ? `
            <h1>Soát vé</h1>

            <div class="card">
              <p>Nhập mã vé demo đã tạo trên trình duyệt này.</p>

              <form id="check-ticket-form" class="stack">
                <input
                  name="code"
                  placeholder="PTT..."
                  required
                  aria-label="Mã vé"
                >

                <button class="primary" type="submit">
                  Kiểm tra
                </button>
              </form>

              <div
                id="check-ticket-result"
                style="margin-top: 25px"
              ></div>
            </div>
          `
          : `
            <h1>Tình trạng ghế theo suất</h1>

            <p class="muted">
              Sơ đồ minh họa, chưa kết nối dữ liệu ghế từ máy chủ.
            </p>

            ${renderSeatMap(true)}
          `}
      </section>
    </div>
  `;
}

/* =========================
   ĐIỀU HƯỚNG
========================= */
function updateAuthHeader() {
  const name = document.querySelector("#account-name");
  const link = document.querySelector("#account-link");
  const guest = document.querySelector("#guest-auth");

  if (!name || !link || !guest) return;

  if (profile) {
    name.textContent =
      profile.name;

    name.hidden = false;
    guest.hidden = true;
    link.href = "#" + getDashboard();
  } else {
    name.textContent = "";
    name.hidden = true;
    guest.hidden = false;
    link.href = "#login";
  }
}
const LOGIN_REQUIRED_ROUTES = [
  "seats", "combos", "combo-list", "checkout", "ticket",
  "profile", "history", "notifications"
];

let pendingRoute = null; // trang đang định vào trước khi bị chuyển sang đăng nhập
function render() {
  const [route, id] =
    (location.hash.slice(1) || "home").split("/");
      if (!profile && LOGIN_REQUIRED_ROUTES.includes(route)) {
        pendingRoute = location.hash.slice(1);
        showToast("Vui lòng đăng nhập để tiếp tục.");
        location.replace("#login");
        return;
      }

  $("#nav-movies").classList.toggle(
    "active",
    ["home", "movies", "detail"].includes(route)
  );

  $("#nav-schedule").classList.toggle(
    "active",
    route === "schedule"
  );

  $("#account-name").textContent =
    profile ? profile.name : "Đăng nhập | Đăng ký";

$("#account-link").href =
  profile ? "#" + getDashboard() : "#login";

  switch (route) {
    case "home":
      renderHome();
      break;

    case "movies":
      renderMovies();
      break;

    case "detail":
      renderDetail(id);
      break;

    case "schedule":
      renderSchedule();
      break;

    case "seats":
      renderSeats();
      break;

    case "combos":
      renderCombos();
      break;

    case "combo-list":
      renderComboList();
      break;

    case "checkout":
      renderCheckout();
      break;

    case "ticket":
      renderTicket(id);
      break;

    case "login":
      renderAuth();
      break;

    case "register":
      renderAuth(true);
      break;

    case "profile":
    case "history":
      renderProfile(route);
      break;

    case "notifications":
      if (!profile) {
        pendingRoute = "notifications";
        navigate("login");
      } else {
        renderNotifications();
        if (profile.role === "customer" && ordersOwner !== profile.id && !ordersError) refreshOrders();
      }
      break;

    case "admin":
      renderAdmin(id || "movies");
      break;

    case "staff":
      renderStaff(id || "seats");
      break;

    case "forgot":
      app.innerHTML = `
        <section class="auth-card">
          <h1>Quên mật khẩu</h1>

          <p>
            Đây là bản demo giao diện.
            Chức năng gửi email khôi phục cần có backend.
          </p>

          <a href="#login">← Quay lại đăng nhập</a>
        </section>
      `;
      break;

    default:
      app.innerHTML = `
        <div class="empty">
          <h1>Không tìm thấy trang</h1>
          <a href="#home">Về trang chủ</a>
        </div>
      `;
  }

  updateAuthHeader();
  renderFooter();
}

/* Footer: danh sách rạp lấy từ MySQL (bảng cinemas) */
function renderFooter() {
  const footer = $("#site-footer");
  if (!footer) return;

  const cinemaList = cinemaInfo.length
    ? cinemaInfo.map((c) => `
        <li>
          <strong>${escapeHTML(c.name)}</strong>
          <span>${escapeHTML(c.address)}</span>
          ${c.phone
            ? `<span>Hotline rạp: ${escapeHTML(c.phone)}</span>`
            : ""}
        </li>
      `).join("")
    : `<li><span>Đang tải danh sách rạp...</span></li>`;

  footer.innerHTML = `
    <div class="footer-grid">
      <div class="footer-col">
        <h4>PTT Cinema</h4>
        <p>Hệ thống rạp chiếu phim hiện đại. Đặt vé nhanh, chọn ghế
           trực tuyến, thêm bắp nước và thanh toán chỉ trong vài bước.</p>
      </div>

      <div class="footer-col">
        <h4>Hệ thống rạp</h4>
        <ul class="footer-cinemas">${cinemaList}</ul>
      </div>

      <div class="footer-col">
        <h4>Khám phá</h4>
        <ul>
          <li><a href="#home">Trang chủ</a></li>
          <li><a href="#movies">Phim</a></li>
          <li><a href="#schedule">Lịch chiếu</a></li>
          <li><a href="#history">Lịch sử đặt vé</a></li>
        </ul>
      </div>

      <div class="footer-col">
        <h4>Liên hệ</h4>
        <ul>
          <li><span>Hotline: 0332153962</span></li>
          <li><span>Email: <a href="mailto:ptt@cinema.vn">ptt@cinema.vn</a></span></li>
          <li><span>Giờ làm việc: 08:00 - 23:30 hằng ngày</span></li>
          <li><a href="#admin">Quản trị</a></li>
          <li><a href="#staff">Nhân viên</a></li>
        </ul>
      </div>
    </div>

  `;
}

/* Banner tự chạy mỗi 3 giây */
setInterval(() => {
  const route = (location.hash.slice(1) || "home").split("/")[0];
  if (route !== "home") return;
  const total = (featured.length ? featured : movies.slice(0, 3)).length;
  if (total < 2) return;
  heroIndex = (heroIndex + 1) % total;
  renderHome();
}, 3000);

window.addEventListener("hashchange", () => {
  render();
  if (/^#(history|ticket|notifications)([/]|$)/.test(location.hash)) refreshOrders();
  window.scrollTo(0, 0);
});

/* =========================
   XỬ LÝ TÌM KIẾM
========================= */

$("#search-form").addEventListener("submit", (event) => {
  event.preventDefault();

  searchQuery = $("#search-input").value.trim();

  navigate("movies");
});

/* =========================
   XỬ LÝ CLICK
========================= */

document.addEventListener("click", async (event) => {
  const stepButton = event.target.closest("[data-booking-step]");

  if (stepButton && !stepButton.disabled) {
    const step = Number(stepButton.dataset.bookingStep);
    const target = { 1: "seats", 2: "combos", 3: "checkout" }[step];

    if (step > 1 && booking.seats.length === 0) {
      showToast("Vui lòng chọn ít nhất một ghế.");
      navigate("seats");
    } else if (target) {
      navigate(target);
    }
    return;
  }

  const button = event.target.closest("[data-action]");

  if (!button) {
    return;
  }

  const {
    action,
    id,
    index,
    seat,
    route,
    date,
    time,
    change,
    code
  } = button.dataset;

  switch (action) {
    case "banner":
      heroIndex = Number(index);
      renderHome();
      break;

    case "detail":
      navigate("detail/" + id);
      break;

    case "date":
      booking.date = date;
      saveBooking();
      render();
      break;

    case "book":
      booking.movieId = Number(id);
      booking.time = time;
      booking.showtimeId = Number(button.dataset.showtimeId);
      booking.requestId = null;
      seatMap = null;
      booking.seats = [];
      booking.quantities = emptyQuantities();
      booking.coupon = "";

      saveBooking();
      navigate("seats");
      break;

    case "seat":
      if (booking.seats.includes(seat)) {
        booking.seats = booking.seats.filter((item) => {
          return item !== seat;
        });
      } else {
        if (booking.seats.length >= 8) {
          showToast("Bạn chỉ được chọn tối đa 8 ghế.");
          return;
        }

        booking.seats.push(seat);
      }

      saveBooking();
      render();
      break;

    case "quantity":
      booking.quantities[Number(index)] = Math.max(
        0,
        Math.min(
          10,
          booking.quantities[Number(index)] + Number(change)
        )
      );

      saveBooking();
      renderCombos();
      break;

    case "next":
      if (booking.seats.length === 0) {
        showToast("Vui lòng chọn ít nhất một ghế.");
        navigate("seats");
        return;
      }

      navigate(route);
      break;

    case "coupon": {
      const total = calculateTotal();

      const promo = promotions.find((item) => item.code === code);

      if (!promo) {
        showToast("Mã giảm giá không còn hiệu lực.");
        return;
      }

      if (total.subtotal < promo.minOrder) {
        showToast(
          `Mã ${promo.code} áp dụng cho đơn từ ${money(promo.minOrder)}.`
        );
        return;
      }

      const method = $("#checkout-form")?.elements.method.value;
      booking.coupon = booking.coupon === code ? "" : code;
      saveBooking();
      renderCheckout();
      if (method) $("#checkout-form").elements.method.value = method;

      break;
    }

    case "ticket":
      navigate("ticket/" + id);
      break;

    case "print":
      window.print();
      break;

    case "logout":
      profile = null;
      resetCustomerOrders();
      navigate("home");
      break;

    case "social":
      location.assign("/api/auth/social/" + encodeURIComponent(id));
      break;
    case "cancel-register":
      pendingRoute = null;
      navigate("home");
      break;

    case "reset-filter":
      searchQuery = "";
      selectedGenres = [];
      selectedLanguage = "";
      sortOrder = "newest";

      $("#search-input").value = "";

      renderMovies();
      break;

    case "cancel-order": {
      const order = orders.find(item => item.id === id);
      if (!order?.canCancel) return;
      openModal(`
        <h2>Xác nhận hủy vé</h2>
        <p>Đơn ${escapeHTML(id)}</p>
        ${order.status === "Đã thanh toán"
          ? `<p>Đơn chưa soát được hủy trước giờ chiếu ít nhất 2 giờ.
                 Dự kiến hoàn ${money(order.paidAmount)}. Phí hủy ${money(0)}.</p>` : ""}
        <label class="field">Lý do hủy
          <textarea id="cancel-reason" maxlength="255"></textarea>
        </label>
        <button class="primary" data-action="confirm-cancel" data-id="${escapeHTML(id)}">Xác nhận hủy</button>
      `);
      break;
    }

    case "confirm-cancel":
      button.disabled = true;
      try {
        await customerApi("/api/bookings/" + encodeURIComponent(id) + "/cancel", "POST",
          { reason: $("#cancel-reason").value });
        closeModal();
        await refreshOrders();
        showToast("Đã hủy đơn.");
      } catch (error) {
        showToast(error.message);
      } finally {
        button.disabled = false;
      }
      break;

    case "reload-orders":
      refreshOrders();
      break;

    case "review":
      openModal(`
        <form id="review-form" data-id="${Number(id)}" class="stack">
          <h2>Đánh giá phim</h2>
          <label class="field">Số sao
            <select name="stars">${[5,4,3,2,1].map(star => `<option>${star}</option>`).join("")}</select>
          </label>
          <label class="field">Nhận xét <textarea name="comment" maxlength="2000"></textarea></label>
          <button class="primary" type="submit">Gửi đánh giá</button>
        </form>
      `);
      break;

    case "edit-movie":
      openMovieForm(id);
      break;

    case "delete-movie":
      if (movies.length <= 1) {
        showToast("Cần giữ ít nhất một phim trong bản demo.");
        return;
      }

      openModal(`
        <h2>Xóa phim?</h2>

        <p>Phim sẽ được xóa khỏi dữ liệu trên trình duyệt.</p>

        <button
          class="primary"
          data-action="confirm-delete"
          data-id="${Number(id)}"
        >
          Xác nhận xóa
        </button>
      `);
      break;

    case "confirm-delete":
      movies = movies.filter((movie) => {
        return movie.id !== Number(id);
      });

      writeStorage("movies", movies);

      closeModal();
      render();
      break;

    case "inspect-seat":
      showToast(
        "Ghế " + seat + " - Thông tin sơ đồ minh họa"
      );
      break;


  }
});

/* =========================
   XỬ LÝ THAY ĐỔI INPUT
========================= */

document.addEventListener("change", (event) => {
  const input = event.target;

  if (input.id === "sort-order") {
    sortOrder = input.value;
    renderMovies();
  }

  if (input.name === "cinema") {
    booking.cinema = input.value;
    saveBooking();
    render();
  }

  if (input.id === "schedule-date") {
    booking.date = input.value || booking.date;
    saveBooking();
    render();
  }
});

document.addEventListener("input", (event) => {
  if (event.target.id !== "admin-search") {
    return;
  }

  const query = event.target.value.toLocaleLowerCase("vi");

  document.querySelectorAll("tbody tr").forEach((row) => {
    row.hidden = !row.textContent
      .toLocaleLowerCase("vi")
      .includes(query);
  });
});

/* =========================
   XỬ LÝ FORM
========================= */

document.addEventListener("submit", async (event) => {
  const form = event.target;

  if (!form.id || form.id === "search-form") {
    return;
  }

  event.preventDefault();

  const formData = new FormData(form);
  const data = Object.fromEntries(formData);

  switch (form.id) {
    case "filter-form":
      selectedGenres = formData.getAll("genre");
      selectedLanguage = data.language;

      renderMovies();
      break;

    case "register-form":
    case "profile-form":
    case "password-form":
    case "review-form": {
      if (data.confirm !== undefined && data.confirm !== data.password) {
        showToast("Mật khẩu nhập lại chưa khớp.");
        return;
      }
      const submit = form.querySelector('[type="submit"]');
      if (submit.disabled) return;
      submit.disabled = true;
      try {
        if (form.id === "register-form") {
          profile = (await customerApi("/api/auth/register", "POST", data)).user;
          resetCustomerOrders();
          const back = pendingRoute;
          pendingRoute = null;
          navigate(back || "profile");
          showToast("Đăng ký thành công.");
        } else if (form.id === "profile-form") {
          profile = (await customerApi("/api/auth/profile", "PATCH", data)).user;
          render();
          showToast("Đã lưu hồ sơ.");
        } else if (form.id === "password-form") {
          await customerApi("/api/auth/password", "POST", data);
          form.reset();
          showToast("Đã đổi mật khẩu.");
        } else {
          await customerApi("/api/movies/" + Number(form.dataset.id) + "/reviews", "POST",
            { stars: Number(data.stars), comment: data.comment });
          closeModal();
          await refreshOrders();
          showToast("Đã gửi đánh giá chờ duyệt.");
        }
      } catch (error) {
        showToast(error.message);
      } finally {
        submit.disabled = false;
      }
      break;
    }

    case "checkout-form": {
      if (!profile) {
        pendingRoute = "checkout";
        navigate("login");
        showToast("Vui lòng đăng nhập để đặt vé.");
        return;
      }
      if (profile.role !== "customer") {
        showToast("Vui lòng dùng tài khoản khách hàng.");
        return;
      }
      if (submittingBooking) return;
      if (!resolveShowtime() || seatMap?.showtimeId !== booking.showtimeId) {
        showToast("Vui lòng tải lại sơ đồ và kiểm tra ghế.");
        navigate("seats");
        return;
      }
      const seatIds = seatMap.seats.filter(seat => booking.seats.includes(seat.row + seat.number))
        .map(seat => seat.id);
      if (!seatIds.length || seatIds.length !== booking.seats.length) {
        showToast("Vui lòng kiểm tra danh sách ghế.");
        return;
      }

      const submit = form.querySelector('[type="submit"]');
      const owner = profile.id;
      const payload = {
        showtimeId: booking.showtimeId, seatIds, method: data.method,
        coupon: booking.coupon, total: calculateTotal().total,
        combos: combos.flatMap((combo, index) => booking.quantities[index]
          ? [{ id: combo.id, quantity: booking.quantities[index] }] : [])
      };
      const signature = JSON.stringify([owner,payload]);
      if (!booking.requestId || booking.requestSignature !== signature) {
        booking.requestId = Array.from(crypto.getRandomValues(new Uint8Array(16)),
          value => value.toString(16).padStart(2, "0")).join("");
        booking.requestSignature = signature;
        saveBooking();
      }
      submittingBooking = submit.disabled = true;
      try {
        const { order } = await customerApi("/api/bookings", "POST", { ...payload, requestId: booking.requestId });
        if (profile?.id !== owner) return;
        if (ordersOwner === owner) orders = [order, ...orders.filter(item => item.id !== order.id)];
        else orders = [order];
        ordersError = "";
        ordersOwner = owner;
        booking.seats = [];
        booking.quantities = emptyQuantities();
        booking.coupon = "";
        booking.requestId = null;
        seatMap = null;
        saveBooking();
        navigate("ticket/" + order.id);
      } catch (error) {
        seatMap = null;
        loadSeatMap();
        showToast(error.message);
      } finally {
        submittingBooking = submit.disabled = false;
      }
      break;
    }

    case "movie-form": {
      const oldId = form.dataset.id;

      const movie = {
        id: oldId
          ? Number(oldId)
          : Math.max(...movies.map((item) => item.id), 0) + 1,

        title: data.title,
        genre: data.genre,
        duration: Number(data.duration),
        release: data.release,
        image: data.image,
        description: data.description
      };

      if (oldId) {
        movies = movies.map((item) => {
          return item.id === Number(oldId) ? movie : item;
        });
      } else {
        movies.push(movie);
      }

      writeStorage("movies", movies);

      closeModal();
      render();

      showToast("Đã lưu phim.");
      break;
    }

    case "check-ticket-form": {
      const code = data.code.trim().toUpperCase();

      const order = orders.find((item) => {
        return item.id === code;
      });

      const result = $("#check-ticket-result");

      if (!order) {
        result.innerHTML = "<h3>Không tìm thấy vé</h3>";
        return;
      }

      if (order.status === "Đã hủy") {
        result.innerHTML = "<h3>Vé đã bị hủy</h3>";
        return;
      }

      if (order.checked) {
        result.innerHTML = `
          <h3>Vé đã được soát trước đó</h3>
        `;
        return;
      }

      result.innerHTML = `
        <h3>✓ Vé mẫu hợp lệ</h3>

        <p>${escapeHTML(order.movieTitle)}</p>

        <p>
          ${order.time} - ${order.date}
          - Ghế ${escapeHTML(order.seats.join(", "))}
        </p>

        <button
          class="primary"
          data-action="admit"
          data-id="${order.id}"
        >
          Xác nhận cho vào
        </button>
      `;

      break;
    }
  }
});

/* =========================
   KHỞI ĐỘNG
========================= */

// Menu tài khoản: Thay đổi thông tin / Đăng xuất
document.addEventListener("click", function (event) {
  const target = event.target;

  // Chuyển sang trang thông tin tài khoản
  if (target.closest('[data-account-menu="edit"]')) {
    event.preventDefault();
    event.stopImmediatePropagation();

    closeModal();
    navigate("profile");
    return;
  }

  // Bấm vào ảnh/tên tài khoản hoặc nút Admin
  const accountButton = target.closest(
    '#account-link, [data-ac="account"]'
  );

  if (!accountButton || !profile) return;

  event.preventDefault();
  event.stopImmediatePropagation();

  openModal(`
    <h2>${escapeHTML(profile.name || "Tài khoản")}</h2>

    <div class="account-menu-options">
      <button type="button" data-account-menu="edit">
        Thay đổi thông tin
      </button>

      <button type="button" data-action="logout">
        Đăng xuất
      </button>
    </div>
  `);
}, true);
let movieSyncRunning = false;

/* Phim nổi bật, rạp và suất chiếu lấy từ MySQL */
async function syncExtraFromServer() {
  let changed = false;

  const load = async (url) => {
    const response = await fetch(url, {
      credentials: "same-origin",
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("Không tải được dữ liệu từ MySQL.");
    }

    return response.json();
  };

  try {
    const data = await load("/api/featured");
    const next = Array.isArray(data.featured) ? data.featured : [];

    if (JSON.stringify(next) !== JSON.stringify(featured)) {
      featured = next;
      changed = true;
    }
  } catch (error) {
    /* giữ dữ liệu cũ */
  }

  try {
    const data = await load("/api/schedule");
    const nextInfo = data.cinemas || [];
    if (JSON.stringify(nextInfo) !== JSON.stringify(cinemaInfo)) {
      cinemaInfo = nextInfo;
      changed = true;
    }
    const nextCinemas = nextInfo.map((c) => c.name);
    const nextShowtimes = data.showtimes || [];

    if (
      JSON.stringify(nextCinemas) !== JSON.stringify(cinemas) ||
      JSON.stringify(nextShowtimes) !== JSON.stringify(showtimes)
    ) {
      cinemas = nextCinemas;
      showtimes = nextShowtimes;
      changed = true;
    }

    if (cinemas.length && !cinemas.includes(booking.cinema)) {
      booking.cinema = cinemas[0];
      saveBooking();
      changed = true;
    }
  } catch (error) {
    /* giữ dữ liệu cũ */
  }

  const loadList = async (url, key, apply) => {
    try {
      const data = await load(url);
      const next = data[key] || [];

      if (apply(next)) {
        changed = true;
      }
    } catch (error) {
      /* giữ dữ liệu cũ */
    }
  };

  await loadList("/api/combos", "combos", (next) => {
    const mapped = next.map((item) => ({ ...item, icon: "🍿🥤" }));

    if (JSON.stringify(mapped) === JSON.stringify(combos)) {
      return false;
    }

    combos = mapped;
    return true;
  });

  if (booking.quantities.length !== combos.length) {
    booking.quantities = emptyQuantities();
    saveBooking();
  }

  await loadList("/api/promotions", "promotions", (next) => {
    if (JSON.stringify(next) === JSON.stringify(promotions)) {
      return false;
    }

    promotions = next;
    return true;
  });

  await loadList("/api/ticket-prices", "prices", (next) => {
    if (JSON.stringify(next) === JSON.stringify(ticketPrices)) {
      return false;
    }

    ticketPrices = next;
    return true;
  });

  if (profile) {
    const owner = profile.id;
    await loadList("/api/notifications", "notifications", (next) => {
      if (profile?.id !== owner || JSON.stringify(next) === JSON.stringify(serverNotifications)) {
        return false;
      }

      serverNotifications = next;
      return true;
    });
  }

  return changed;
}

async function syncMoviesFromServer() {
  if (movieSyncRunning) return;
  movieSyncRunning = true;

  try {
    const response = await fetch("/api/movies", {
      credentials: "same-origin",
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("Không tải được danh sách phim từ MySQL.");
    }

    const data = await response.json();

    if (!Array.isArray(data.movies)) {
      throw new Error("Dữ liệu phim không đúng định dạng.");
    }

    let changed =
      JSON.stringify(movies) !== JSON.stringify(data.movies);

    movies = data.movies;

    if (await syncExtraFromServer()) {
      changed = true;
    }

    const route = (location.hash.slice(1) || "home").split("/")[0];
    if (changed && ["home", "movies", "detail", "schedule", "seats", "combos", "combo-list",
      "checkout", "notifications"].includes(route)) render();
  } catch (error) {
    showToast(error.message);
  } finally {
    movieSyncRunning = false;
  }
}

async function restoreSession() {
  try {
    const result = await customerApi("/api/auth/me");
    if (result.user) {
      profile = result.user;
      updateAuthHeader();
    }
  } catch {
    /* chưa đăng nhập */
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  await restoreSession();
  syncMoviesFromServer();
});

window.addEventListener("hashchange", () => {
  if (!location.hash.startsWith("#admin")) {
    syncMoviesFromServer();
  }
});

window.addEventListener("focus", () => {
  syncMoviesFromServer();
  if (/^#(history|ticket|notifications)([/]|$)/.test(location.hash)) refreshOrders();
});