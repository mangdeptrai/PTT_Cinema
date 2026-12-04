/* Phải tải file này trước script.js trong index.html. */
(() => {
  const menu = [
    ["movies", "Quản lý phim"],
    ["cinemas", "Rạp & phòng chiếu"],
    ["showtimes", "Lịch chiếu"],
    ["prices", "Quản lý giá vé"],
    ["combos", "Quản lý combo bắp nước"],
    ["promotions", "Khuyến mãi"],
    ["orders", "Đơn đặt vé"],
    ["reviews", "Duyệt đánh giá"],
    ["users", "Quản lý người dùng"],
    ["revenue", "Thống kê doanh thu"],
    ["hot", "Thống kê phim hot, sản phẩm bán chạy"]
  ];

  const labels = {
    room_count: "Số phòng",
    seat_count: "Số ghế",
    id: "ID",
    title: "Tên phim",
    genre: "Thể loại",
    language: "Ngôn ngữ",
    duration_minutes: "Thời lượng",
    release_date: "Khởi chiếu",
    director: "Đạo diễn",
    actors: "Diễn viên",
    description: "Nội dung",
    age_rating: "Độ tuổi",
    poster_url: "Poster",
    trailer_url: "Trailer",
    status: "Trạng thái",
    name: "Tên",
    address: "Địa chỉ",
    phone: "Số điện thoại",
    cinema_id: "Rạp",
    room_id: "Phòng",
    movie_id: "Phim",
    user_id: "Khách hàng",
    showtime_id: "Suất",
    room_type: "Định dạng",
    start_time: "Bắt đầu",
    end_time: "Kết thúc",
    format: "Định dạng",
    seat_type: "Loại ghế",
    day_type: "Loại ngày",
    time_from: "Từ giờ",
    time_to: "Đến giờ",
    price: "Giá",
    effective_from: "Áp dụng từ",
    components: "Thành phần",
    image_url: "Ảnh",
    code: "Mã",
    discount_type: "Loại giảm",
    discount_value: "Mức giảm",
    min_order_amount: "Đơn tối thiểu",
    start_date: "Ngày bắt đầu",
    end_date: "Ngày kết thúc",
    max_uses: "Lượt tối đa",
    used_count: "Đã dùng",
    target_audience: "Đối tượng",
    reject_reason: "Lý do từ chối",
    full_name: "Họ tên",
    email: "Email",
    role: "Vai trò",
    booking_code: "Mã đơn",
    total_amount: "Tổng tiền",
    created_at: "Thời gian đặt",
    stars: "Số sao",
    comment: "Nhận xét"
  };

  const cols = {
    movies: [
      "poster_url", "title", "genre",
      "duration_minutes", "release_date"
    ],
    cinemas: ["name", "address", "room_count", "status"],
    rooms: ["cinema_id", "name", "room_type", "seat_count"],
    showtimes: [
      "movie_id", "room_id", "start_time",
      "end_time", "format", "status"
    ],
    prices: [
      "seat_type", "day_type", "time_from",
      "time_to", "format", "price"
    ],
    combos: ["name", "components", "price", "status"],
    promotions: [
      "code", "discount_type", "discount_value",
      "min_order_amount", "start_date", "end_date", "used_count"
    ],
    orders: [
      "booking_code", "user_id", "showtime_id",
      "total_amount", "status", "created_at"
    ],
    users: ["full_name", "email", "phone", "role", "status"]
  };

  const inline = ["showtimes", "prices", "promotions", "users"];

  const S = {
    page: "movies",
    data: null,
    look: {},
    q: "",
    filter: "",
    genre: "",
    number: 1,
    edit: null,
    rf: { from: "", to: "", cinema: "", group: "day", criteria: "tickets" },
    reportError: "",
    seats: [],
    room: null,
    changes: new Map()
  };

  let version = 0;

  const el = selector => document.querySelector(selector);

  const esc = value =>
    String(value ?? "").replace(/[&<>"']/g, character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]);

  const cash = number =>
    new Intl.NumberFormat("vi-VN").format(number) + " đ";

  const title = () =>
    menu.find(item =>
      item[0] === (S.page === "rooms" ? "cinemas" : S.page)
    )?.[1] || "Admin";

  async function api(url, options = {}) {
    const response = await fetch(url, {
      credentials: "same-origin",
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    });

    const contentType = response.headers.get("content-type") || "";

    if (!contentType.includes("application/json")) {
      throw new Error(
        "Không nhận được JSON. Kiểm tra Flask và phần đăng ký admin_console trong app.py."
      );
    }

    const data = await response.json();

    if (!response.ok) {
      const error = new Error(
        data.message || "Không thực hiện được yêu cầu."
      );
      error.status = response.status;
      throw error;
    }

    return data;
  }

  function header() {
    const name = el("#account-name");
    const account = el("#account-link");
    const guest = el("#guest-auth");

    if (!name || !account || !guest) return;

    const user = typeof profile === "undefined" ? null : profile;

    name.textContent = user
      ? user.name
      : "";

    name.hidden = !user;
    name.style.display = user ? "inline" : "none";

    guest.hidden = Boolean(user);
    guest.style.display = user ? "none" : "flex";

    // Lối tắt quay lại trang quản trị / trang nhân viên khi đang ở giao diện khách hàng.
    const accountArea = el(".account-area");
    let adminReturn = el("#admin-return");
    const returnTarget = user?.role === "admin"
      ? { href: "#admin/movies", text: "← Trang quản trị", mode: "ac-mode" }
      : user?.role === "staff"
        ? { href: "#staff/seats", text: "← Trang nhân viên", mode: "sf-mode" }
        : null;

    if (returnTarget) {
      if (!adminReturn && accountArea) {
        adminReturn = document.createElement("a");
        adminReturn.id = "admin-return";
        adminReturn.className = "admin-return-link";
        accountArea.append(adminReturn);
      }
      if (adminReturn) {
        adminReturn.href = returnTarget.href;
        adminReturn.textContent = returnTarget.text;
        adminReturn.hidden = document.body.classList.contains(returnTarget.mode);
      }
    } else if (adminReturn) {
      adminReturn.remove();
    }

    account.href = user
      ? "#" + (
          user.role === "admin"
            ? "admin/movies"
            : user.role === "staff"
              ? "staff/seats"
              : "profile"
        )
      : "#login";

    document
      .querySelectorAll('.footer a[href="#admin"]')
      .forEach(link => {
        link.hidden = user?.role !== "admin";
      });

    document
      .querySelectorAll('.footer a[href="#staff"]')
      .forEach(link => {
        link.hidden = !["admin", "staff"].includes(user?.role);
      });
  }

  window.updateAuthHeader = header;

  async function logout() {
    try {
      await api("/api/auth/logout", { method: "POST" });
      profile = null;
      resetCustomerOrders();
      el("#modal")?.close();
      header();
      navigate("home");
    } catch (error) {
      showToast(error.message);
    }
  }

  function shell() {
    el("#app").innerHTML = `
      <div class="ac-shell">
        <aside class="ac-side">
          <div class="ac-side-heading">
            <h1>Admin</h1>
            <button type="button" class="ac-collapse" data-ac="toggle-sidebar" aria-label="Thu gọn thanh quản trị" title="Thu gọn / mở rộng">‹</button>
          </div>

          <nav>
            ${menu.map(([id, text]) => `
              <a
                href="#admin/${id}"
                title="${text}"
                data-short="${text.trim().charAt(0)}"
                class="${
                  (S.page === "rooms" ? "cinemas" : S.page) === id
                    ? "on"
                    : ""
                }"
              >
                <span>${text}</span>
              </a>
            `).join("")}
          </nav>

          <div class="ac-side-bottom">
            <a href="#home">← Trang khách hàng</a>
            <button data-ac="logout">Đăng xuất</button>
          </div>
        </aside>

        <section class="ac-main">
          <header class="ac-top">
            <h1>${title()}</h1>

            <label class="ac-search">
              ⌕
              <input
                id="ac-search"
                placeholder="Tìm kiếm..."
                aria-label="Tìm kiếm"
                value="${esc(S.q)}"
              >
            </label>

            <button data-ac="account">
              ${esc(profile.name)} ▾
            </button>
          </header>

          <div id="ac-content">
            <p>Đang tải dữ liệu...</p>
          </div>
        </section>
      </div>
    `;
  }

  async function admin(page = "movies") {
    if (page === "stats") page = "revenue";

    if (!menu.some(item => item[0] === page) && page !== "rooms") {
      page = "movies";
    }

    if (S.page !== page) {
      S.page = page;
      S.q = "";
      S.filter = "";
      S.genre = "";
      S.number = 1;
      S.edit = null;
    }

    const own = ++version;
    shell();

    try {
      const report = ["revenue", "hot"].includes(page);

      S.reportError = "";

      const [data, lookups] = await Promise.all([
        report
          ? api("/api/console/" + page + "?" + reportQuery()).catch(error => {
              if (error.status === 400) {
                S.reportError = error.message;
                return null;
              }
              throw error;
            })
          : api("/api/console/data/" + page),
        api("/api/console/lookups")
      ]);

      if (
        own !== version ||
        !document.body.classList.contains("ac-mode")
      ) return;

      S.data = data;
      S.look = lookups;

      if (report) drawReport();
      else draw();
    } catch (error) {
      if (own !== version) return;

      if ([401, 403].includes(error.status)) {
        profile = null;
        header();
        navigate("login");
      } else {
        el("#ac-content").innerHTML = `
          <p role="alert">${esc(error.message)}</p>
          <button data-ac="reload">Thử lại</button>
        `;
      }
    }
  }

  function fmtTime(text) {
    const d = new Date(text);
    if (isNaN(d)) return String(text);
    const p = n => String(n).padStart(2, "0");
    return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())} ` +
      `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
  }

  function value(key, item) {
    if (item === null || item === "") return "—";

    if (S.look[key]) {
      return esc(
        S.look[key].find(
          option => String(option.id) === String(item)
        )?.label || item
      );
    }

    if (key === "poster_url") {
      return `
        <img
          class="ac-poster"
          src="assets/${esc(String(item).split("/").pop())}"
          alt="Poster"
        >
      `;
    }

    if (
      ["price", "total_amount", "min_order_amount"].includes(key)
    ) {
      return cash(item);
    }

    if (key === "created_at" && S.page === "orders") {
      return esc(fmtTime(item));
    }

    if (key === "duration_minutes") return esc(item) + " phút";

    return esc(item);
  }

  function input(field, row) {
    const current = row?.[field.key] ?? field.default ?? "";
    const attributes = `
      name="${field.key}"
      ${field.required ? "required" : ""}
    `;

    const choices = S.look[field.key]?.map(
      option => [option.id, option.label]
    ) || (field.choices || []).map(option => [option, option]);

    if (choices.length) {
      return `
        <label>
          ${labels[field.key] || field.key}
          <select ${attributes}>
            ${choices.map(([id, text]) => `
              <option
                value="${esc(id)}"
                ${String(id) === String(current) ? "selected" : ""}
              >
                ${esc(text)}
              </option>
            `).join("")}
          </select>
        </label>
      `;
    }

    if (field.kind === "textarea") {
      return `
        <label>
          ${labels[field.key] || field.key}
          <textarea ${attributes} rows="3">${esc(current)}</textarea>
        </label>
      `;
    }

    let text = String(current);

    if (field.kind === "datetime-local") {
      text = text.replace(" ", "T");
    }

    if (
      field.kind === "time" &&
      /^\d:\d\d:\d\d$/.test(text)
    ) {
      text = "0" + text;
    }

    return `
      <label>
        ${labels[field.key] || field.key}
        <input
          ${attributes}
          type="${field.key === "email" ? "email" : field.kind}"
          ${field.kind === "number" ? 'min="0" step="any"' : ""}
          value="${esc(text)}"
        >
      </label>
    `;
  }

  function form(row) {
    return `
      <form
        id="ac-form"
        data-id="${row?.id || ""}"
        data-page="${S.page}"
      >
        ${S.data.fields.map(field => input(field, row)).join("")}

        ${S.page === "users" && !row ? `
          <label>
            Mật khẩu mới
            <input
              name="password"
              type="password"
              minlength="8"
              required
            >
          </label>
        ` : ""}

        ${S.page === 'promotions' ? '<label><input type="checkbox" name="notify_customers"> Gửi thông báo trên website cho khách chọn kênh push</label>' : ''}
        <div class="ac-actions">
          <button class="primary" type="submit">Lưu</button>
          <button type="button" data-ac="clear">Hủy</button>
        </div>
      </form>
    `;
  }

  function draw(orderId) {
    const rows = S.data.rows.filter(row =>
      (!S.filter || row.status === S.filter) &&
      (!S.genre || row.genre === S.genre) &&
      Object.entries(row)
        .map(([key, item]) =>
          S.look[key]?.find(
            option => String(option.id) === String(item)
          )?.label || item
        )
        .join(" ")
        .toLocaleLowerCase("vi")
        .includes(S.q.toLocaleLowerCase("vi"))
    );

    const states = [
      ...new Set(S.data.rows.map(row => row.status).filter(Boolean))
    ];

    const toolbar = `
      ${["rooms", "cinemas"].includes(S.page) ? `
        <div class="ac-tabs">
          <a href="#admin/cinemas">Rạp</a>
          <a href="#admin/rooms">Phòng chiếu</a>
        </div>
      ` : ""}

      <div class="ac-tools">
        <select id="ac-status" aria-label="Trạng thái">
          <option value="">Trạng thái: Tất cả</option>
          ${states.map(state => `
            <option ${S.filter === state ? "selected" : ""}>
              ${esc(state)}
            </option>
          `).join("")}
        </select>

        ${S.page === "movies" ? `
          <select id="ac-genre" aria-label="Thể loại">
            <option value="">Thể loại: Tất cả</option>
            ${[
              ...new Set(S.data.rows.map(row => row.genre))
            ].map(genre => `
              <option ${S.genre === genre ? "selected" : ""}>
                ${esc(genre)}
              </option>
            `).join("")}
          </select>
        ` : ""}

        ${S.data.create ? `
          <button class="primary" data-ac="new">+ Thêm mới</button>
        ` : ""}
      </div>
    `;

    if (S.page === "reviews") {
      el("#ac-content").innerHTML = toolbar + rows.map(row => `
        <article class="ac-review">
          <h3>
            ${value("movie_id", row.movie_id)} ·
            <span>${"★".repeat(row.stars)}</span>
          </h3>

          <b>${value("user_id", row.user_id)}</b>
          <p>${esc(row.comment)}</p>

          <small>
            ${esc(row.status)} ${esc(row.reject_reason || "")}
          </small>

          <div class="ac-actions">
            <button
              class="primary"
              data-ac="approve"
              data-id="${row.id}"
            >Duyệt</button>

            <button data-ac="edit" data-id="${row.id}">
              Từ chối
            </button>

            <button data-ac="hide" data-id="${row.id}">
              Ẩn
            </button>
          </div>
        </article>
      `).join("");

      return;
    }

    const pages = Math.max(1, Math.ceil(rows.length / 8));
    S.number = Math.min(S.number, pages);

    const shown = rows.slice(
      (S.number - 1) * 8,
      S.number * 8
    );

    const keys = cols[S.page];

    const table = `
      <div class="ac-scroll">
        <table>
          <thead>
            <tr>
              ${keys.map(key => `
                <th>${labels[key] || key}</th>
              `).join("")}
              <th>Thao tác</th>
            </tr>
          </thead>

          <tbody>
            ${shown.map(row => `
              <tr>
                ${keys.map(key => `
                  <td>${value(key, row[key])}</td>
                `).join("")}

                <td>
                  <div class="ac-row-actions">
                    <button
                      data-ac="view"
                      data-id="${row.id}"
                      title="Chi tiết"
                    >◉</button>

                    ${S.data.edit ? `
                      <button
                        data-ac="edit"
                        data-id="${row.id}"
                        title="Sửa"
                      >✎</button>
                    ` : ""}

                    ${S.data.delete ? `
                      <button
                        data-ac="delete"
                        data-id="${row.id}"
                        title="Xóa"
                      >⌫</button>
                    ` : ""}

                    ${S.page === "rooms" ? `
                      <button
                        data-ac="seats"
                        data-id="${row.id}"
                        title="Sơ đồ ghế"
                      >▦</button>
                    ` : ""}
                  </div>
                </td>
              </tr>
            `).join("") || `
              <tr>
                <td colspan="${keys.length + 1}">
                  Không có dữ liệu phù hợp.
                </td>
              </tr>
            `}
          </tbody>
        </table>
      </div>

      <div class="ac-pages">
        ${Array.from({ length: pages }, (_, index) => `
          <button
            data-ac="page"
            data-id="${index + 1}"
            class="${S.number === index + 1 ? "on" : ""}"
          >
            ${index + 1}
          </button>
        `).join("")}
      </div>
    `;

    let side = "";

    if (inline.includes(S.page)) {
      side = `
        <aside class="ac-editor">
          <h2>Thêm / Sửa</h2>
          ${form(S.data.rows.find(row => row.id === S.edit))}
        </aside>
      `;
    } else if (S.page === "rooms") {
      side = `
        <aside class="ac-editor" id="ac-room">
          Bấm ▦ để mở sơ đồ ghế.
        </aside>
      `;
    } else if (S.page === "orders") {
      side = `
        <aside class="ac-editor" id="ac-order">
          Chọn đơn để xem chi tiết.
        </aside>
      `;
    }

    el("#ac-content").innerHTML = toolbar + (
      side
        ? `<div class="ac-split"><section>${table}</section>${side}</div>`
        : table
    );

    if (S.page === "orders" && shown[0]) {
      detail(orderId ?? shown[0].id);
    }
  }

  function reportQuery() {
    const f = S.rf;
    const q = new URLSearchParams();
    if (f.from) q.set("from", f.from);
    if (f.to) q.set("to", f.to);
    if (f.cinema) q.set("cinema", f.cinema);
    if (S.page === "revenue") q.set("group", f.group);
    else q.set("criteria", f.criteria);
    return q.toString();
  }

  function periodLabel(key) {
    const parts = String(key).split("-");
    if (parts.length === 2) return `${parts[1]}/${parts[0]}`;
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return key;
  }

  function reportFilters() {
    const f = S.rf;
    const cinemas = S.look.cinema_id || [];

    return `
      <div class="ac-tools ac-report-filters">
        <label>Từ ngày
          <input id="rf-from" type="date" value="${esc(f.from)}">
        </label>
        <label>Đến ngày
          <input id="rf-to" type="date" value="${esc(f.to)}">
        </label>
        <label>Rạp
          <select id="rf-cinema">
            <option value="">Tất cả rạp</option>
            ${cinemas.map(c => `
              <option value="${c.id}" ${String(c.id) === String(f.cinema) ? "selected" : ""}>
                ${esc(c.label)}
              </option>`).join("")}
          </select>
        </label>
        ${S.page === "revenue" ? `
          <label>Nhóm theo
            <select id="rf-group">
              ${[["day", "Ngày"], ["week", "Tuần"], ["month", "Tháng"]].map(([v, t]) => `
                <option value="${v}" ${f.group === v ? "selected" : ""}>${t}</option>`).join("")}
            </select>
          </label>
        ` : `
          <label>Tiêu chí
            <select id="rf-criteria">
              <option value="tickets" ${f.criteria === "tickets" ? "selected" : ""}>Số vé / số lượng</option>
              <option value="revenue" ${f.criteria === "revenue" ? "selected" : ""}>Doanh thu</option>
            </select>
          </label>
        `}
        <button class="primary" data-ac="report-apply">Xem báo cáo</button>
        <button data-ac="report-reset">Đặt lại</button>
        ${S.reportError || S.reportEmpty ? "" : `
          <button class="primary" data-ac="export" data-format="xlsx">Xuất Excel</button>
        `}
        <span id="ac-export-msg" role="alert"></span>
      </div>
    `;
  }

  function revenueChart(rows) {
    const width = Math.max(560, rows.length * 56);
    const height = 240;
    const left = 70, bottom = 34, top = 14;
    const max = Math.max(...rows.map(r => Math.max(r.paid, r.net)), 1);
    const plotH = height - bottom - top;
    const step = (width - left - 10) / rows.length;
    const bar = Math.min(26, step / 3);
    const y = v => top + plotH - Math.max(0, v) / max * plotH;

    const grid = [0, 0.5, 1].map(t => `
      <line x1="${left}" x2="${width - 10}" y1="${y(max * t)}" y2="${y(max * t)}" stroke="#e1c9d3"/>
      <text x="${left - 6}" y="${y(max * t) + 4}" text-anchor="end" font-size="11" fill="#6b2f4d">
        ${esc(new Intl.NumberFormat("vi-VN", { notation: "compact" }).format(max * t))}
      </text>`).join("");

    const bars = rows.map((r, i) => {
      const x = left + step * i + step / 2;
      return `
        <rect x="${x - bar}" y="${y(r.paid)}" width="${bar}" height="${top + plotH - y(r.paid)}" fill="#d9a7c7">
          <title>${esc(periodLabel(r.period))} · Đã thanh toán: ${esc(cash(r.paid))}</title>
        </rect>
        <rect x="${x}" y="${y(r.net)}" width="${bar}" height="${top + plotH - y(r.net)}" fill="#6b2f4d">
          <title>${esc(periodLabel(r.period))} · Doanh thu thực: ${esc(cash(r.net))}</title>
        </rect>
        <text x="${x}" y="${height - 12}" text-anchor="middle" font-size="11" fill="#6b2f4d">${esc(periodLabel(r.period))}</text>`;
    }).join("");

    return `
      <article class="ac-report ac-chart">
        <h2>Biểu đồ doanh thu</h2>
        <p class="ac-legend">
          <i style="background:#d9a7c7"></i> Đã thanh toán
          <i style="background:#6b2f4d"></i> Doanh thu thực
        </p>
        <div class="ac-scroll">
          <svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Biểu đồ doanh thu">
            ${grid}${bars}
          </svg>
        </div>
      </article>`;
  }

  function drawRevenue(report) {
    const groupName = { day: "Ngày", week: "Tuần bắt đầu", month: "Tháng" }[report.group];

    return `
      <div class="ac-metrics">
        ${[
          ["Đơn đã thanh toán", cash(report.paid)],
          ["Tiền đã hoàn lại", cash(report.refunded)],
          ["Doanh thu thực", cash(report.net)]
        ].map(([heading, amount]) => `
          <article>${heading}<strong>${amount}</strong></article>`).join("")}
      </div>

      ${revenueChart(report.periods)}

      <article class="ac-report">
        <h2>Bảng số liệu theo ${groupName.toLowerCase()}</h2>
        <div class="ac-scroll">
          <table>
            <thead><tr>
              <th>${groupName}</th><th>Đã thanh toán</th><th>Hoàn tiền</th><th>Doanh thu thực</th>
            </tr></thead>
            <tbody>
              ${report.periods.map(r => `
                <tr>
                  <td>${esc(periodLabel(r.period))}</td>
                  <td>${cash(r.paid)}</td>
                  <td>${cash(r.refunded)}</td>
                  <td><b>${cash(r.net)}</b></td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </article>

      <article class="ac-report">
        <h2>Doanh thu theo rạp</h2>
        <div class="ac-scroll">
          <table>
            <thead><tr>
              <th>Rạp</th><th>Đã thanh toán</th><th>Hoàn tiền</th><th>Doanh thu thực</th>
            </tr></thead>
            <tbody>
              ${report.cinemas.map(r => `
                <tr>
                  <td>${esc(r.cinema)}</td>
                  <td>${cash(r.paid)}</td>
                  <td>${cash(r.refunded)}</td>
                  <td><b>${cash(r.net)}</b></td>
                </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </article>`;
  }

  function drawHot(report) {
    const byRevenue = report.criteria === "revenue";
    const metric = row => byRevenue ? row.revenue : row.quantity;

    const ranking = (heading, unit, rows) => {
      const max = Math.max(...rows.map(metric), 1);

      return `
        <article class="ac-report">
          <h2>${heading}</h2>
          ${rows.map((row, index) => `
            <div class="ac-bar">
              <span>${index + 1}. ${esc(row.title)}</span>
              <div><i style="width:${Math.max(2, metric(row) / max * 100)}%"></i></div>
              <b>${row.quantity} ${unit} · ${cash(row.revenue)}</b>
            </div>`).join("") || "Chưa có dữ liệu."}
        </article>`;
    };

    return `
      <div class="ac-report-grid">
        ${ranking("Phim bán chạy", "vé", report.movies)}
        ${ranking("Combo bán chạy", "phần", report.combos)}
      </div>`;
  }

  function drawReport() {
    const report = S.data;
    const empty = report && (
      S.page === "revenue"
        ? !report.periods.length
        : !report.movies.length && !report.combos.length
    );

    let body;
    S.reportEmpty = Boolean(empty);

    if (S.reportError) {
      body = `<p class="ac-error" role="alert">${esc(S.reportError)}</p>`;
    } else if (empty) {
      body = `<p class="ac-error" role="alert">Không có dữ liệu trong khoảng thời gian này</p>`;
    } else {
      body = S.page === "revenue" ? drawRevenue(report) : drawHot(report);
    }

    el("#ac-content").innerHTML = reportFilters() + body;
  }

  async function detail(id) {
    const box = el("#ac-order");
    if (!box) return;
    box.dataset.orderId = id;

    try {
      const order = await api("/api/console/orders/" + id);
      if (!box.isConnected || box.dataset.orderId !== String(id)) return;

      box.innerHTML = `
        <h2>Chi tiết ${esc(order.booking_code)}</h2>

        <div class="ac-highlight">
          <b>${esc(order.title)}</b>
          <p>${esc(order.cinema)} · ${esc(order.room)}</p>
          <p>Giờ chiếu: ${esc(fmtTime(order.start_time))}</p>
          <p>Đặt lúc: <b>${esc(fmtTime(order.created_at))}</b></p>
          <p>
            Ghế:
            ${order.tickets.map(ticket =>
              esc(ticket.row_label + ticket.seat_number)
            ).join(", ")}
          </p>
        </div>

        <p>${esc(order.full_name)}</p>
        <p>${esc(order.status)} · ${cash(order.total_amount)}</p>
        ${order.combos.map(combo => `<p>${esc(combo.name)} × ${combo.quantity} · ${cash(combo.unit_price)}</p>`).join("")}
        <form class="ac-form" data-order-action>
          ${order.status === "Chờ thanh toán" || order.refunds.some(refund => refund.status === "Chờ xử lý")
            ? '<label>Mã giao dịch đã đối soát <input name="reference" maxlength="64"></label>' : ""}
          ${order.status === "Chờ thanh toán"
            ? '<button type="submit" value="pay">Xác nhận đã nhận tiền</button>' : ""}
          ${["Chờ thanh toán","Đã thanh toán"].includes(order.status)
            ? '<button type="submit" value="cancel">Hủy đơn</button>' : ""}
          ${order.refunds.some(refund => refund.status === "Chờ xử lý")
            ? '<button type="submit" value="refund">Xác nhận đã hoàn tiền</button>' : ""}
        </form>

        <h3>Thanh toán / Lịch sử đơn</h3>

        ${order.payments.map(payment => `
          <p>
            ${esc(payment.method)} ·
            ${cash(payment.amount)} ·
            ${esc(payment.status)}
          </p>
        `).join("")}

        ${order.refunds.map(refund => `
          <p>
            Hoàn tiền: ${cash(refund.amount)} ·
            ${esc(refund.status)}
          </p>
        `).join("")}
        ${order.incidents.length ? "<h3>Sự cố vé</h3>" : ""}
        ${order.incidents.map(incident => `
          <p><b>${esc(incident.type)}</b> · ${esc(incident.action)} · ${esc(incident.status)}</p>
          <p>${esc(incident.description)}</p>
        `).join("")}
      `;

      box.querySelector("[data-order-action]").addEventListener("submit", async event => {
        event.preventDefault();
        event.stopPropagation();
        const button = event.submitter;
        if (!button || button.disabled) return;
        const action = button.value;
        const reference = event.currentTarget.elements.reference?.value.trim() || "";
        if (action !== "cancel" && !reference) {
          showToast("Vui lòng nhập mã giao dịch đã đối soát.");
          return;
        }
        if (!window.confirm(button.textContent + "?")) return;
        button.disabled = true;
        try {
          await api("/api/console/orders/" + id + "/action", {
            method: "POST", body: JSON.stringify({ action, reference })
          });
          showToast("Đã cập nhật đơn.");
          const updated = await api("/api/console/data/orders");
          if (!box.isConnected || box.dataset.orderId !== String(id)) return;
          S.data = updated;
          draw(id);
        } catch (error) {
          showToast(error.message);
        } finally {
          button.disabled = false;
        }
      });
    } catch (error) {
      if (box.isConnected && box.dataset.orderId === String(id)) box.textContent = error.message;
    }
  }

  function seatMap() {
    const box = el("#ac-room");
    if (!box) return;

    box.innerHTML = `
      <h2>Sơ đồ phòng #${S.room}</h2>
      <div class="ac-screen">Màn hình</div>

      <label>
        Chế độ sửa
        <select id="ac-seat-mode">
          <option>Thường</option>
          <option>VIP</option>
          <option>Đôi</option>
          <option>Khóa/Mở</option>
        </select>
      </label>

      <div class="ac-scroll">
        ${[
          ...new Set(S.seats.map(seat => seat.row_label))
        ].map(row => `
          <div class="ac-seat-row">
            <b>${esc(row)}</b>

            ${S.seats
              .filter(seat => seat.row_label === row)
              .map(seat => `
                <button
                  class="ac-seat ${
                    seat.seat_type === "VIP"
                      ? "vip"
                      : seat.seat_type === "Đôi"
                        ? "couple"
                        : ""
                  }"
                  data-ac="seat"
                  data-id="${seat.id}"
                >
                  ${seat.is_blocked ? "×" : seat.seat_number}
                </button>
              `).join("")}
          </div>
        `).join("")}
      </div>

      <p>
        Hồng nhạt: Thường · Hồng đất: VIP · Đậm: Đôi · ×: Khóa
      </p>

      <button
        class="primary"
        data-ac="save-seats"
        ${S.changes.size ? "" : "disabled"}
      >
        Lưu sơ đồ (${S.changes.size})
      </button>
    `;
  }

  document.addEventListener("click", async event => {
    const button = event.target.closest("[data-ac]");
    if (!button || button.disabled) return;

    const action = button.dataset.ac;
    const id = Number(button.dataset.id);

    try {
      if (action === "logout") {
        await logout();
        return;
      }

      if (action === "toggle-sidebar") {
        const shellElement = el(".ac-shell");
        if (shellElement) {
          const collapsed = shellElement.classList.toggle("ac-collapsed");
          button.textContent = collapsed ? "›" : "‹";
          button.setAttribute("aria-label", collapsed ? "Mở rộng thanh quản trị" : "Thu gọn thanh quản trị");
        }
        return;
      }

      if (action === "account") {
        openModal(`
          <h2>${esc(profile.name)}</h2>
          <p>${esc(profile.email)}</p>
          <button data-ac="logout">Đăng xuất</button>
        `);
        return;
      }

      if (action === "reload") {
        await admin(S.page);
        return;
      }

      if (action === "page") {
        S.number = id;
        draw();
        return;
      }

      if (action === "clear") {
        S.edit = null;
        el("#modal")?.close();
        draw();
        return;
      }

      if (action === "edit" || action === "new") {
        S.edit = action === "new" ? null : id;

        if (inline.includes(S.page)) {
          draw();
          return;
        }

        const row = S.data.rows.find(item => item.id === S.edit);

        openModal(`
          <h2>${action === "new" ? "Thêm mới" : "Sửa"}</h2>
          ${form(
            S.page === "reviews"
              ? { ...row, status: "Từ chối" }
              : row
          )}
        `);
        return;
      }

      if (action === "view") {
        if (S.page === "orders") {
          await detail(id);
          return;
        }

        const row = S.data.rows.find(item => item.id === id);

        openModal(`
          <h2>Chi tiết</h2>
          ${Object.entries(row).map(([key, item]) => `
            <p>
              <b>${labels[key] || key}:</b> ${value(key, item)}
            </p>
          `).join("")}
        `);
        return;
      }

      if (action === "delete") {
        openModal(`
          <h2>Xóa bản ghi #${id}?</h2>
          <p>Thao tác sẽ xóa dữ liệu trong MySQL.</p>
          <button
            class="primary"
            data-ac="confirm-delete"
            data-id="${id}"
          >
            Xác nhận xóa
          </button>
        `);
        return;
      }

      if (action === "confirm-delete") {
        button.disabled = true;

        await api("/api/console/data/" + S.page + "/" + id, {
          method: "DELETE"
        });

        el("#modal")?.close();
        await admin(S.page);
        return;
      }

      if (action === "approve" || action === "hide") {
        await api("/api/console/data/reviews/" + id, {
          method: "PUT",
          body: JSON.stringify({
            status: action === "approve" ? "Đã duyệt" : "Ẩn",
            reject_reason: null
          })
        });

        await admin("reviews");
        return;
      }

      if (action === "seats") {
        S.room = id;
        S.changes.clear();

        S.seats = (
          await api("/api/console/rooms/" + id + "/seats")
        ).seats;

        seatMap();
        return;
      }

      if (action === "seat") {
        const mode = el("#ac-seat-mode").value;
        const seat = S.seats.find(item => item.id === id);

        if (mode === "Khóa/Mở") {
          seat.is_blocked = seat.is_blocked ? 0 : 1;
        } else {
          seat.seat_type = mode;
        }

        S.changes.set(id, {
          id,
          seat_type: seat.seat_type,
          is_blocked: seat.is_blocked ? 1 : 0
        });

        seatMap();
        el("#ac-seat-mode").value = mode;
        return;
      }

      if (action === "save-seats") {
        button.disabled = true;

        await api("/api/console/rooms/" + S.room + "/seats", {
          method: "PUT",
          body: JSON.stringify({
            seats: [...S.changes.values()]
          })
        });

        S.changes.clear();
        seatMap();
        showToast("Đã lưu sơ đồ.");
        return;
      }

      if (action === "report-apply") {
        S.rf.from = el("#rf-from").value;
        S.rf.to = el("#rf-to").value;
        S.rf.cinema = el("#rf-cinema").value;
        if (el("#rf-group")) S.rf.group = el("#rf-group").value;
        if (el("#rf-criteria")) S.rf.criteria = el("#rf-criteria").value;

        if (S.rf.from && S.rf.to && S.rf.from > S.rf.to) {
          S.reportError = "Khoảng thời gian không hợp lệ";
          S.data = null;
          drawReport();
          return;
        }

        await admin(S.page);
        return;
      }

      if (action === "report-reset") {
        S.rf = { from: "", to: "", cinema: "", group: "day", criteria: "tickets" };
        await admin(S.page);
        return;
      }

      if (action === "export") {
        const message = el("#ac-export-msg");
        message.textContent = "";
        button.disabled = true;

        try {
          const response = await fetch(
            `/api/console/export/${S.page}?${reportQuery()}&format=${button.dataset.format}`,
            { credentials: "same-origin" }
          );

          if (!response.ok) {
            let text = "Xuất báo cáo thất bại, vui lòng thử lại";
            try { text = (await response.json()).message || text; } catch (e) { /* giữ mặc định */ }
            throw new Error(text);
          }

          const url = URL.createObjectURL(await response.blob());
          const link = document.createElement("a");
          link.href = url;
          link.download = `bao-cao-${S.page}.${button.dataset.format}`;
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          showToast("Đã xuất báo cáo.");
        } catch (error) {
          message.textContent = error.message === "Failed to fetch"
            ? "Xuất báo cáo thất bại, vui lòng thử lại"
            : error.message;
        } finally {
          button.disabled = false;
        }

        return;
      }
    } catch (error) {
      button.disabled = false;
      showToast(error.message);
    }
  });

  document.addEventListener("input", event => {
    if (
      event.target.id === "ac-search" &&
      S.data &&
      !["revenue", "hot"].includes(S.page)
    ) {
      S.q = event.target.value;
      S.number = 1;
      draw();
    }
  });

  document.addEventListener("change", event => {
    if (event.target.id === "ac-status") {
      S.filter = event.target.value;
      S.number = 1;
      draw();
    }

    if (event.target.id === "ac-genre") {
      S.genre = event.target.value;
      S.number = 1;
      draw();
    }

  });

  document.addEventListener("submit", async event => {
    const formElement = event.target;
    if (formElement.id !== "ac-form") return;

    event.preventDefault();

    const button = formElement.querySelector('[type="submit"]');
    if (button.disabled) return;

    button.disabled = true;

    try {
      await api(
        "/api/console/data/" +
        formElement.dataset.page +
        (formElement.dataset.id ? "/" + formElement.dataset.id : ""),
        {
          method: formElement.dataset.id ? "PUT" : "POST",
          body: JSON.stringify(
            Object.fromEntries(new FormData(formElement))
          )
        }
      );

      el("#modal")?.close();
      S.edit = null;

      await admin(S.page);
      showToast("Đã lưu vào MySQL.");
    } catch (error) {
      button.disabled = false;
      showToast(error.message);
    }
  });

  // Xử lý đăng nhập trước phần tài khoản demo của script.js.
  document.addEventListener("submit", async event => {
    if (event.target.id !== "login-form") return;

    event.preventDefault();
    event.stopImmediatePropagation();

    const formElement = event.target;
    const button =
      formElement.querySelector('[type="submit"]') ||
      formElement.querySelector("button");

    if (button.disabled) return;
    button.disabled = true;

    try {
      profile = (
        await api("/api/auth/login", {
          method: "POST",
          body: JSON.stringify(
            Object.fromEntries(new FormData(formElement))
          )
        })
      ).user;

      resetCustomerOrders();
      header();
      const back = profile.role === "customer" ? pendingRoute : null;
      pendingRoute = null;
      navigate(back || (profile.role === "customer" ? "home" : getDashboard()));
      showToast("Đăng nhập thành công!");
    } catch (error) {
      showToast(error.message);
    } finally {
      button.disabled = false;
    }
  }, true);

  document.addEventListener("click", event => {
    if (event.target.closest('[data-action="logout"]')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      logout();
    }
  }, true);

  document.addEventListener("DOMContentLoaded", async () => {
    const originalRender = window.render;
    let ready = false;

    window.updateAuthHeader = header;

    window.getRole = () => profile?.role || "guest";

    window.getDashboard = () =>
      getRole() === "admin"
        ? "admin/movies"
        : getRole() === "staff"
          ? "staff/seats"
          : "profile";

    window.renderAdmin = admin;

    window.render = () => {
      if (!ready) {
        el("#app").innerHTML = `
          <p class="empty">Đang kiểm tra đăng nhập...</p>
        `;
        return;
      }

      const route = (
        location.hash.slice(1) || "home"
      ).split("/")[0];

      const role = getRole();

      document.body.classList.toggle(
        "ac-mode",
        route === "admin" && role === "admin"
      );

      if (route === "admin" && role !== "admin") {
        navigate(profile ? getDashboard() : "login");
        return;
      }

      if (
        route === "staff" &&
        !["admin", "staff"].includes(role)
      ) {
        navigate(profile ? getDashboard() : "login");
        return;
      }

      if (route === "login" && profile) {
        navigate(getDashboard());
        return;
      }

      originalRender();
      header();
    };

    profile = null;
    render();

    try {
      profile = (await api("/api/auth/me")).user;
    } catch (error) {
      if (![401, 403].includes(error.status)) {
        showToast(error.message);
      }
    }

    ready = true;
    render();
  });
})();