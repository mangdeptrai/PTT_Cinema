(() => {
  const $ = selector => document.querySelector(selector);

  const esc = value =>
    String(value ?? "").replace(/[&<>"']/g, character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]);

  const states = {
    empty: "Đang trống",
    held: "Đang giữ",
    sold: "Đã bán",
    locked: "Đã khóa",
    checked: "Đã soát"
  };

  const S = {
    page: "",
    options: null,
    room: "",
    show: "",
    seats: [],
    selected: null,
    orders: [],
    order: null,
    ticket: null,
    code: "",
    stream: null,
    frame: 0,
    request: 0
  };

  async function api(path, options = {}) {
    const response = await fetch("/api/staff/" + path, {
      credentials: "same-origin",
      ...options,
      headers: {
        "Content-Type": "application/json"
      }
    });

    if (
      !(response.headers.get("content-type") || "")
        .includes("application/json")
    ) {
      throw new Error(
        "Kiểm tra register_staff trong app.py rồi khởi động lại Flask."
      );
    }

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Không thực hiện được yêu cầu."
      );
    }

    return data;
  }

  function stopCamera() {
    cancelAnimationFrame(S.frame);

    S.stream?.getTracks().forEach(track => track.stop());
    S.stream = null;
  }

  function shell(page) {
  S.page = page;

  const titles = {
    seats: "Tình trạng ghế theo suất",
    checkin: "Soát vé",
    incidents: "Sự cố vé"
  };

  const menu = [
    ["seats", "Tình trạng ghế"],
    ["checkin", "Soát vé"],
    ["incidents", "Sự cố vé"]
  ];

  $("#app").innerHTML = `
    <div class="sf-shell">
      <aside class="sf-sidebar">
        <h1>Nhân viên</h1>

        <nav>
          ${menu.map(([id, text]) => `
            <a
              class="${page === id ? "on" : ""}"
              href="#staff/${id}"
            >
              ${text}
            </a>
          `).join("")}
        </nav>

        <div class="sf-sidebar-bottom">
          <a class="sf-back" href="#home">
            ← Trang khách hàng
          </a>

          <button type="button" data-ac="logout">
            Đăng xuất
          </button>
        </div>
      </aside>

      <main class="sf-main">
        <header class="sf-topbar">
          <h1>${titles[page]}</h1>

          <button
            type="button"
            class="sf-account-button"
            data-ac="account"
          >
            ${esc(profile?.name || "Nhân viên")} ▾
          </button>
        </header>

        <div id="sf-content" aria-live="polite">
          Đang tải...
        </div>
      </main>
    </div>
  `;
}

  async function renderStaff(page = "seats") {
    stopCamera();

    if (page === "scan") page = "checkin";

    if (!["seats", "checkin", "incidents"].includes(page)) {
      page = "seats";
    }

    shell(page);

    const own = ++S.request;

    try {
      if (page === "seats") {
        S.options = await api("options");

        if (own !== S.request) return;

        if (
          !S.options.rooms.some(room =>
            String(room.id) === S.room
          )
        ) {
          S.room = String(S.options.rooms[0]?.id || "");
        }

        drawSeats();
        await refreshSeats();
      } else if (page === "checkin") {
        drawCheckin();
      } else {
        drawIncidents();
      }
    } catch (error) {
      if (own === S.request) {
        $("#sf-content").textContent = error.message;
      }
    }
  }

  function roomShows() {
    return S.options.shows.filter(show =>
      String(show.room_id) === S.room
    );
  }

  function drawSeats() {
    const list = roomShows();

    if (!list.some(show => String(show.id) === S.show)) {
      S.show = String(list[0]?.id || "");
    }

    $("#sf-content").innerHTML = `
      <div class="sf-controls">
        <label>
          Phòng
          <select id="sf-room">
            ${S.options.rooms.map(room => `
              <option
                value="${room.id}"
                ${String(room.id) === S.room ? "selected" : ""}
              >
                ${esc(room.name)} · ${esc(room.cinema)}
              </option>
            `).join("")}
          </select>
        </label>

        <label>
          Suất
          <select id="sf-show">
            ${list.map(show => `
              <option
                value="${show.id}"
                ${String(show.id) === S.show ? "selected" : ""}
              >
                ${esc(show.start_time.replace("T", " "))}
                · ${esc(show.title)}
              </option>
            `).join("") || `
              <option>Chưa có suất chiếu</option>
            `}
          </select>
        </label>

        <button class="sf-primary" data-sf="refresh">
          ↻ Làm mới
        </button>
      </div>

      <div class="sf-seat-layout">
        <section>
          <div class="sf-map-scroll">
            <div class="sf-map">
              <div class="sf-screen">Màn hình</div>
              <div id="sf-grid"></div>
            </div>
          </div>

          <div class="sf-legend">
            ${[
              "held", "empty", "sold", "locked", "checked"
            ].map(state => `
              <span>
                <i class="${state}">
                  ${state === "locked" ? "♙" : ""}
                </i>
                ${states[state]}
              </span>
            `).join("")}
          </div>
        </section>

        <aside class="sf-details">
          <h2>▣ Tình trạng ghế</h2>
          <div id="sf-seat-detail">
            Chọn một ghế trên sơ đồ.
          </div>
        </aside>
      </div>
    `;

    drawGrid();
  }

  function drawGrid() {
    const box = $("#sf-grid");

    if (!box) return;

    const max = Math.max(
      1,
      ...S.seats.map(seat => seat.seat_number)
    );

    const rows = [...new Set(
      S.seats.map(seat => seat.row_label)
    )];

    box.innerHTML = S.seats.length
      ? rows.map(row => `
          <div
            class="sf-seat-row"
            style="grid-template-columns:22px repeat(${max},1fr)"
          >
            <b>${esc(row)}</b>

            ${Array.from({ length: max }, (_, index) => {
              const seat = S.seats.find(item =>
                item.row_label === row &&
                item.seat_number === index + 1
              );

              if (!seat) return "<span></span>";

              return `
                <button
                  class="
                    sf-seat
                    ${seat.state}
                    ${seat.seat_type === "Đôi" ? "couple" : ""}
                    ${S.selected === seat.id ? "selected" : ""}
                  "
                  data-sf="seat"
                  data-id="${seat.id}"
                  title="${esc(row + (index + 1))}: ${states[seat.state]}"
                  aria-label="${esc(row + (index + 1))}: ${states[seat.state]}"
                >
                  ${seat.state === "locked" ? "♙" : ""}
                </button>
              `;
            }).join("")}
          </div>
        `).join("")
      : "<p>Suất này chưa có dữ liệu ghế.</p>";

    const seat = S.seats.find(item =>
      item.id === S.selected
    );

    $("#sf-seat-detail").innerHTML = seat
      ? `
        <div class="sf-info">
          ♧ <b>Ghế:</b>
          <strong>
            ${esc(
              seat.row_label +
              String(seat.seat_number).padStart(2, "0")
            )}
          </strong>
        </div>

        <div class="sf-info">
          ▱ <b>Mã đơn:</b>
          <strong>${esc(seat.booking_code || "—")}</strong>
        </div>

        <div class="sf-info">
          <b>Trạng thái vé:</b>
          <strong class="${seat.state}">
            ${states[seat.state]}
          </strong>
        </div>

        ${seat.scanned_at ? `
          <p>Đã soát: ${esc(seat.scanned_at)}</p>
        ` : ""}
      `
      : "Chọn một ghế trên sơ đồ.";
  }

  async function refreshSeats() {
    const show = S.show;

    if (!show) {
      S.seats = [];
      drawGrid();
      return;
    }

    const data = await api("seats/" + show);

    if (S.page !== "seats" || S.show !== show) return;

    S.seats = data.seats;
    drawGrid();
  }

  function drawCheckin() {
    S.ticket = null;

    $("#sf-content").innerHTML = `
      <section class="sf-check-card">
        <div class="sf-camera">
          <video id="sf-video" playsinline muted></video>

          <button data-sf="camera">
            Quét mã QR (camera)
          </button>

          <button data-sf="stop" hidden>
            Dừng camera
          </button>
        </div>

        <form id="sf-check-form" class="sf-check-form">
          <input
            name="code"
            maxlength="255"
            required
            placeholder="Hoặc nhập mã vé"
            aria-label="Mã vé"
          >
          <button class="sf-primary">Kiểm tra</button>
        </form>

        <h2>Kết quả</h2>

        <div class="sf-result" id="sf-result">
          Chưa kiểm tra vé.
        </div>
      </section>
    `;
  }

  async function lookupTicket(code) {
    stopCamera();
    S.code = code;
    S.ticket = null;

    const data = await api(
      "ticket?code=" + encodeURIComponent(code)
    );

    if (S.page !== "checkin") return;

    S.ticket = data;
    const ticket = data.ticket;

    $("#sf-result").innerHTML = `
      <span class="sf-badge ${data.valid ? "valid" : "invalid"}">
        ${data.valid ? "Hợp lệ" : esc(data.reason)}
      </span>

      <p>
        ${esc(ticket.title)} · ${esc(ticket.start_time)}
      </p>

      <p>
        ${esc(ticket.cinema)} · ${esc(ticket.room)}
        · Ghế ${esc(ticket.row_label + ticket.seat_number)}
      </p>

      <p>
        ${ticket.scanned_at
          ? "Đã soát lúc " + esc(ticket.scanned_at)
          : "Chưa soát"
        }
      </p>

      <button
        class="sf-primary"
        data-sf="confirm"
        ${data.valid ? "" : "disabled"}
      >
        Xác nhận cho vào
      </button>
    `;
  }

  async function startCamera() {
    if (!("BarcodeDetector" in window)) {
      throw new Error(
        "Trình duyệt chưa hỗ trợ đọc QR trực tiếp. " +
        "Bạn nhập mã vé ở ô bên dưới."
      );
    }

    stopCamera();

    const detector = new BarcodeDetector({
      formats: ["qr_code"]
    });

    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" }
    });

    if (S.page !== "checkin") {
      stream.getTracks().forEach(track => track.stop());
      return;
    }

    S.stream = stream;

    const video = $("#sf-video");
    video.srcObject = stream;

    await video.play();

    video.style.display = "block";
    $('[data-sf="stop"]').hidden = false;

    async function scan() {
      if (!S.stream || S.page !== "checkin") return;

      try {
        const codes = await detector.detect(video);

        if (codes[0]) {
          await lookupTicket(codes[0].rawValue);
          return;
        }
      } catch (error) {
        stopCamera();
        showToast(error.message);
        return;
      }

      S.frame = requestAnimationFrame(scan);
    }

    scan();
  }

  function drawIncidents() {
    $("#sf-content").innerHTML = `
      <form id="sf-search-form" class="sf-search-order">
        <input
          name="q"
          required
          maxlength="255"
          placeholder="Tra cứu mã đơn/SĐT/email"
          aria-label="Tra cứu đơn"
        >

        <button class="sf-primary">Tìm</button>
      </form>

      <div class="sf-incident-layout">
        <section>
          <div id="sf-order">
            Nhập mã đơn, số điện thoại hoặc email để tra cứu.
          </div>
          <div id="sf-history"></div>
        </section>

        <aside class="sf-incident-panel">
          <h2>Xử lý sự cố</h2>

          <form id="sf-incident-form">
            <select
              name="type"
              required
              aria-label="Loại sự cố"
            >
              <option value="">Loại sự cố</option>

              ${[
                "Không nhận được vé",
                "Trùng ghế",
                "Trừ tiền không có vé",
                "Khác"
              ].map(type => `
                <option>${type}</option>
              `).join("")}
            </select>

            <textarea
              name="description"
              maxlength="5000"
              required
              placeholder="Mô tả"
              aria-label="Mô tả"
            ></textarea>

            <label>Mã vé cần đổi ghế
              <input name="ticketCode" maxlength="30">
            </label>
            <label>Ghế mới cùng loại
              <input name="targetSeat" maxlength="10" placeholder="Ví dụ A3">
            </label>

            ${[
              "Gửi lại vé điện tử",
              "Đổi ghế tương đương",
              "Hoàn tiền",
              "Chuyển Admin"
            ].map((action, index) => `
              <button
                class="${index === 0 ? "sf-primary" : ""}"
                name="action"
                value="${action}"
                disabled
              >
                ${action}
              </button>
            `).join("")}

            <small>
              Các nút ghi nhận yêu cầu. Email, đổi ghế và hoàn tiền
              cần được bộ phận phụ trách thực hiện.
            </small>
          </form>
        </aside>
      </div>
    `;
  }

  function drawOrderDetail() {
    const order = S.orders.find(item =>
      item.id === S.order
    );

    if (!order) return;

    $("#sf-order").innerHTML = `
      <div class="sf-order-card">
        <label>
          Chọn đơn
          <select id="sf-order-select">
            ${S.orders.map(item => `
              <option
                value="${item.id}"
                ${item.id === order.id ? "selected" : ""}
              >
                ${esc(item.booking_code)}
              </option>
            `).join("")}
          </select>
        </label>

        <h2>Đơn ${esc(order.booking_code)}</h2>

        <div class="sf-order-summary">
          <b>${esc(order.title)}</b>

          <p>
            ${esc(order.full_name)} · ${esc(order.room)}
            · ${esc(order.start_time)}
          </p>

          <p>
            ${esc(order.status)}
            · ${Number(order.total_amount).toLocaleString("vi-VN")} đ
          </p>

          ${order.tickets.map(ticket => `
            <p>
              ${esc(ticket.ticket_code)}
              · Ghế ${esc(ticket.row_label + ticket.seat_number)}
              · ${esc(ticket.status)}
            </p>
          `).join("") || "<p>Chưa có vé.</p>"}

          ${order.payments.map(payment => `
            <p>
              ${esc(payment.method)}
              · ${Number(payment.amount).toLocaleString("vi-VN")} đ
              · ${esc(payment.status)}
            </p>
          `).join("")}
        </div>
      </div>
    `;

    $("#sf-history").innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Mã SC</th>
            <th>Loại</th>
            <th>Trạng thái</th>
          </tr>
        </thead>

        <tbody>
          ${order.incidents.map(incident => `
            <tr>
              <td>SC${incident.id}</td>
              <td>${esc(incident.type)}</td>
              <td>
                ${incident.escalated_to_admin && incident.status === "Chờ xử lý"
                  ? "Chuyển Admin"
                  : esc(incident.status)
                }
              </td>
            </tr>
          `).join("") || `
            <tr>
              <td colspan="3">Chưa có sự cố.</td>
            </tr>
          `}
        </tbody>
      </table>
    `;

    $("#sf-incident-form")
      .querySelectorAll("button")
      .forEach(button => {
        button.disabled = false;
      });
  }

  async function searchOrders(query) {
    const data = await api(
      "orders?q=" + encodeURIComponent(query)
    );

    if (S.page !== "incidents") return;

    S.orders = data.orders;
    S.order = S.orders[0]?.id;

    if (!S.order) {
      $("#sf-order").textContent = "Không tìm thấy đơn.";
      $("#sf-history").innerHTML = "";

      $("#sf-incident-form")
        .querySelectorAll("button")
        .forEach(button => {
          button.disabled = true;
        });

      return;
    }

    drawOrderDetail();
  }

  document.addEventListener("change", async event => {
    try {
      if (event.target.id === "sf-room") {
        S.room = event.target.value;
        S.show = "";
        S.selected = null;
        S.seats = [];

        drawSeats();
        await refreshSeats();
      }

      if (event.target.id === "sf-show") {
        S.show = event.target.value;
        S.selected = null;
        S.seats = [];

        await refreshSeats();
      }

      if (event.target.id === "sf-order-select") {
        S.order = Number(event.target.value);
        drawOrderDetail();
      }
    } catch (error) {
      showToast(error.message);
    }
  });

  document.addEventListener("click", async event => {
    const button = event.target.closest("[data-sf]");

    if (!button || button.disabled) return;

    try {
      if (button.dataset.sf === "seat") {
        S.selected = Number(button.dataset.id);
        drawGrid();
      }

      if (button.dataset.sf === "refresh") {
        button.disabled = true;
        await refreshSeats();
      }

      if (button.dataset.sf === "camera") {
        await startCamera();
      }

      if (button.dataset.sf === "stop") {
        stopCamera();
      }

      if (button.dataset.sf === "confirm") {
        button.disabled = true;

        await api("checkin", {
          method: "POST",
          body: JSON.stringify({ code: S.code })
        });

        await lookupTicket(S.code);
        showToast("Đã xác nhận cho vào.");
      }
    } catch (error) {
      showToast(error.message);
    } finally {
      if (
        button.isConnected &&
        button.dataset.sf !== "confirm"
      ) {
        button.disabled = false;
      }
    }
  });

  document.addEventListener("submit", async event => {
    const form = event.target;

    if (![
      "sf-check-form",
      "sf-search-form",
      "sf-incident-form"
    ].includes(form.id)) return;

    event.preventDefault();

    const button = event.submitter || form.querySelector("button");

    if (button?.disabled) return;
    if (button) button.disabled = true;

    try {
      const data = Object.fromEntries(new FormData(form));

      if (form.id === "sf-check-form") {
        try {
          await lookupTicket(data.code.trim());
        } catch (error) {
          S.ticket = null;
          $("#sf-result").textContent = error.message;
        }
      }

      if (form.id === "sf-search-form") {
        await searchOrders(data.q.trim());
      }

      if (form.id === "sf-incident-form") {
        if (!S.order) {
          throw new Error("Chọn đơn trước.");
        }

        const response = await api("incidents", {
          method: "POST",
          body: JSON.stringify({
            ...data,
            booking_id: S.order,
            action: event.submitter.value
          })
        });

        const order = S.orders.find(item =>
          item.id === S.order
        );

        await searchOrders(order.booking_code);
        showToast(response.message);
      }
    } catch (error) {
      showToast(error.message);
    } finally {
      if (button?.isConnected) {
        button.disabled = false;
      }
    }
  });

  document.addEventListener("DOMContentLoaded", () => {
    const originalRender = window.render;

    window.renderStaff = renderStaff;

    window.render = () => {
      const staff =
        location.hash.startsWith("#staff") &&
        ["admin", "staff"].includes(getRole());

      document.body.classList.toggle("sf-mode", staff);

      if (!staff) {
        S.request++;
        stopCamera();
      }

      originalRender();
    };

    render();
  });

  window.addEventListener("pagehide", stopCamera);
})();