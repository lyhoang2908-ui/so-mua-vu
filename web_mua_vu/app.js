/* ==========================================================================
   SỔ MÙA VỤ ĐƠN GIẢN - Logic Quản Lý Vụ Mùa, Chi Phí, Lịch Tự Động & Xuất Excel (.xlsx)
   ========================================================================== */
(function () {
  "use strict";

  var STORAGE_KEY = "SO_MUA_VU_SIMPLE_WEB_V1";

  // 5 nhóm chi phí trực quan
  var CATEGORIES = {
    land:       { id: "land",       name: "Làm đất",        icon: "🚜", color: "#D97706", bg: "#FEF3C7" },
    seeds:      { id: "seeds",      name: "Giống",          icon: "🌱", color: "#16A34A", bg: "#DCFCE7" },
    fertilizer: { id: "fertilizer", name: "Phân bón",       icon: "🧪", color: "#0284C7", bg: "#E0F2FE" },
    pesticide:  { id: "pesticide",  name: "Thuốc BVTV",     icon: "💊", color: "#E11D48", bg: "#FFE4E6" },
    other:      { id: "other",      name: "Gặt / Tưới / Khác", icon: "🌾", color: "#7C3AED", bg: "#EDE9FE" }
  };

  // Gợi ý nhập nhanh 1 chạm theo từng nhóm (nhân sẵn theo diện tích vụ mùa)
  var QUICK_PRESETS = {
    land: [
      { label: "Cày xới & trang phẳng", title: "Cày xới, trục trạc & trang phẳng mặt ruộng", perAreaQty: 1, unit: "Công", price: 280000, note: "Xới sâu 12-15cm, trang phẳng chống đọng vũng, đánh rãnh thoát phèn." },
      { label: "Vôi + Nấm Trichoderma", title: "Bón Vôi nông nghiệp + Nấm Trichoderma xử lý rạ", perAreaQty: 1, unit: "Công", price: 75000, note: "25kg vôi/công + phun Trichoderma giúp mục rạ nhanh, ngừa ngộ độc hữu cơ." },
      { label: "Đắp bờ / Vét mương", title: "Thuê nhân công đắp bờ, đánh rãnh thoát nước", perAreaQty: 1, unit: "Công", price: 40000, note: "Đánh rãnh chữ thập sâu 20cm để thoát phèn và dễ phơi ruộng." }
    ],
    seeds: [
      { label: "Mua lúa giống xác nhận", title: "Mua lúa giống xác nhận (Sạ thưa)", perAreaQty: 12, unit: "Kg", price: 18500, note: "Ngâm 24h (thay nước mỗi 8h), ủ ấm 36h nứt nanh u mắt cóc." },
      { label: "Thuốc trộn giống / Kích rễ", title: "Thuốc xử lý hạt giống ngừa bọ trĩ đầu vụ", perAreaQty: 1, unit: "Gói/Chai", price: 25000, note: "Trộn đều vào giống trước khi sạ 2-3 giờ giúp mầm khỏe, ngừa bù lạch." },
      { label: "Công phun sạ giống", title: "Thuê máy phun giống / công sạ lúa", perAreaQty: 1, unit: "Công", price: 35000, note: "Sạ hàng hoặc phun máy đều tay khi mặt bùn vừa lắng trong." }
    ],
    fertilizer: [
      { label: "Phân Đợt 1 (7-10 NSS)", title: "Phân Đợt 1 (Nhử rễ: 5kg Urea + 3kg DAP/công)", perAreaQty: 8, unit: "Kg", price: 14500, note: "Giữ nước láng mặt 3cm, rải khi lá lúa khô sương buổi sáng." },
      { label: "Phân Đợt 2 (18-22 NSS)", title: "Phân Đợt 2 (Đẻ nhánh: Urea + DAP + NPK)", perAreaQty: 14, unit: "Kg", price: 15200, note: "Thúc đẻ nhánh hữu hiệu; đến 28 NSS rút cạn nước phơi ruộng 5-7 ngày." },
      { label: "Phân Đợt 3 (40-45 NSS)", title: "Phân Đợt 3 (Đón đòng: 4kg Urea + 5kg Kali/công)", perAreaQty: 9, unit: "Kg", price: 14200, note: "Xé bẹ thấy tim đèn 1-2mm, lá ngả vàng tranh mới bón." },
      { label: "Phân nuôi hạt / Kali", title: "Phân bón lá Canxi-Bo + Siêu Kali vô gạo", perAreaQty: 1, unit: "Công", price: 45000, note: "Giúp lúa trổ thoát nhanh, hạt vàng sáng, chắc tới cậy." }
    ],
    pesticide: [
      { label: "Thuốc cỏ + Ốc đầu vụ", title: "Thuốc trừ cỏ tiền nảy mầm + Thuốc ốc bươu vàng", perAreaQty: 1, unit: "Công", price: 95000, note: "Phun sau sạ 1-3 ngày khi mặt ruộng đủ ẩm, sau 2 ngày cho nước vào giữ cỏ." },
      { label: "Sâu cuốn lá + Đạo ôn lá", title: "Thuốc Sâu cuốn lá nhỏ + Ngừa Đạo ôn lá", perAreaQty: 1, unit: "Công", price: 110000, note: "Pha thuốc bột WP trước, nhũ dầu EC sau; phun chiều mát." },
      { label: "Rầy nâu + Khô vằn + Bìa lá", title: "Thuốc đặc trị Rầy nâu + Khô vằn + Cháy bìa lá", perAreaQty: 1, unit: "Công", price: 130000, note: "Phun kỹ xuống phần gốc bẹ lúa nơi rầy cám trú ẩn." },
      { label: "Phun cử Trổ lẹt xẹt & Trổ đều", title: "Phun Đạo ôn cổ bông + Lem lép hạt + Vi khuẩn", perAreaQty: 1, unit: "Công", price: 150000, note: "Phun sáng sớm hoặc chiều mát (tránh 9h-11h30 trưa lúc lúa phơi màu)." }
    ],
    other: [
      { label: "Máy gặt đập liên hợp", title: "Thuê máy gặt đập liên hợp thu hoạch", perAreaQty: 1, unit: "Công", price: 320000, note: "Rút cạn nước trước cắt 10 ngày, thu hoạch khi lúa chín vàng 85-90%." },
      { label: "Bơm tát nước / Dầu bơm", title: "Chi phí bơm tưới tiêu nước trong vụ", perAreaQty: 1, unit: "Công", price: 90000, note: "Tưới ngập - khô xen kẽ giúp tiết kiệm nước và cứng cây." },
      { label: "Thuê bay Drone phun thuốc", title: "Tiền công thuê máy bay Drone phun thuốc", perAreaQty: 1, unit: "Công", price: 35000, note: "Pha ~2.5 - 3 lít nước/công, khuấy tan hoàn toàn từng loại thuốc." }
    ]
  };

  // Thư viện giống lúa gọn dễ tra cứu
  var VARIETY_LIBRARY = [
    { name: "Đài Thơm 8", days: 93, seedRate: 12, note: "Cơm dẻo thơm, dễ bán lúa tươi giá tốt. Chú ý ngừa đạo ôn cổ bông lúc trổ lẹt xẹt." },
    { name: "OM18", days: 95, seedRate: 12, note: "Cứng cây, chịu mặn nhẹ 2-3‰, gạo dài xuất khẩu. Ngừa cháy bìa lá mùa mưa." },
    { name: "OM5451", days: 90, seedRate: 13, note: "Ngắn ngày, nhẹ phân, dễ canh tác. Không bón dư Đạm cuối vụ tránh đổ ngã." },
    { name: "ST25", days: 102, seedRate: 9, note: "Gạo thượng hạng giá cao. Phải sạ thưa (8-10kg/công), giảm 30% Đạm, tăng Kali." },
    { name: "IR50404", days: 87, seedRate: 14, note: "Rất ngắn ngày, vô gạo nhanh. Nhiễm đạo ôn & rầy nâu nên cần thăm đồng kỹ." },
    { name: "Jasmine 85", days: 97, seedRate: 12, note: "Gạo thơm dẻo truyền thống. Chú ý phòng bệnh bạc lá và khô vằn giai đoạn đòng." }
  ];

  // 10 mốc lịch canh tác tự động tính từ Ngày xuống giống (offsetDays)
  var SCHEDULE_TEMPLATE = [
    { id: "m1", offset: -10, cat: "land",       title: "Làm đất, phun Trichoderma & cày xới", desc: "Xới sâu 12-15cm, ngâm nước nhử lúa cỏ rồi trục nhận chìm; không đốt rơm rạ." },
    { id: "m2", offset: -3,  cat: "land",       title: "Bón lót Vôi hạ phèn, trang phẳng & đánh rãnh", desc: "Rải 20-25kg vôi/công, trang phẳng mặt ruộng và kéo rãnh thoát nước sâu 20cm." },
    { id: "m3", offset: -2,  cat: "seeds",      title: "Ngâm giống 24h & Ủ ấm 36h", desc: "Đãi bỏ hạt lép, ngâm nước sạch 24h (thay nước mỗi 8h), ủ đến khi nứt nanh u mắt cóc." },
    { id: "m4", offset: 0,   cat: "seeds",      title: "Xuống giống (0 NSS - Ngày sạ)", desc: "Sạ thưa đều tay theo định mức; giữ rãnh thoát nước tốt tránh đọng vũng làm thối mầm." },
    { id: "m5", offset: 2,   cat: "pesticide",  title: "Phun thuốc cỏ tiền nảy mầm & trừ ốc (1-3 NSS)", desc: "Phun khi mặt bùn đủ ẩm; sau phun 2-3 ngày đưa nước láng mặt giữ ẩm ém cỏ." },
    { id: "m6", offset: 8,   cat: "fertilizer", title: "Bón phân Đợt 1 - Nhử rễ, đẻ nhánh sớm (7-10 NSS)", desc: "Bón ~5kg Urea + 3kg DAP/công khi lá khô sương, giữ mực nước 2-3cm." },
    { id: "m7", offset: 20,  cat: "fertilizer", title: "Bón phân Đợt 2 - Đẻ nhánh rộ (18-22 NSS)", desc: "Bón ~6kg Urea + 5kg DAP + 3-4kg NPK/công; kiểm tra sâu cuốn lá & đạo ôn lá." },
    { id: "m8", offset: 28,  cat: "other",      title: "Rút cạn nước phơi ruộng 5-7 ngày (28-35 NSS)", desc: "Xiết khô nước đến khi mặt đất nứt chân chim giúp rễ ăn sâu, cứng lóng gốc chống đổ ngã." },
    { id: "m9", offset: 42,  cat: "fertilizer", title: "Bón phân Đợt 3 - Đón đòng (40-45 NSS)", desc: "Xé thân thấy tim đèn 1-2mm và lá vàng tranh: bón ~4kg Urea + 5kg Kali/công." },
    { id: "m10", offset: 62, cat: "pesticide",  title: "Phun 2 cử quyết định: Trổ lẹt xẹt & Trổ đều (58-68 NSS)", desc: "Ngừa Đạo ôn cổ bông + Lem lép hạt + Rầy nâu. Tránh phun lúc 9h-11h30 trưa." },
    { id: "m11", offset: null, cat: "other",    title: "Thu hoạch lúa chín vàng 85-90%", desc: "Rút cạn nước trước gặt 10 ngày để máy gặt chạy không lún, giảm thất thoát." }
  ];

  // Định mức phân bón chuẩn trên 1 Công (1.300m²) để tự động nhân theo diện tích
  var FERT_PLAN = [
    { stage: "Đợt 1 (7-10 NSS) • Nhử rễ",     urea: 5, dap: 3, npk: 0, kali: 0, tip: "Giữ nước 3cm, rải lúc lá khô sương" },
    { stage: "Đợt 2 (18-22 NSS) • Đẻ nhánh",  urea: 6, dap: 5, npk: 4, kali: 0, tip: "Chỗ lúa xanh đậm giảm 30% Urea" },
    { stage: "Đợt 3 (40-45 NSS) • Đón đòng",  urea: 4, dap: 0, npk: 0, kali: 5, tip: "Xé bẹ có tim đèn 1-2mm mới bón" },
    { stage: "Đợt 4 (Sau trổ) • Vô gạo chắc", urea: 0, dap: 0, npk: 2, kali: 2, tip: "Chỉ dặm chỗ đất gò hoặc phun Siêu Kali" }
  ];

  var LAND_CHECKLIST_ITEMS = [
    { id: "lc1", text: "Phun nấm Trichoderma phân hủy rơm rạ (không đốt đồng), xới vùi trước sạ 10-12 ngày." },
    { id: "lc2", text: "Ngâm nước 3-5 ngày nhử lúa cỏ & cỏ dại mọc lên rồi trục nhận chìm." },
    { id: "lc3", text: "Rải 20-25 kg Vôi nông nghiệp/công hạ phèn, khử chua đất trước lần trục cuối." },
    { id: "lc4", text: "Trang phẳng mặt ruộng (chênh lệch < 3cm) để dễ giữ nước và tiết kiệm phân, thuốc." },
    { id: "lc5", text: "Đánh rãnh thoát nước sâu 20cm quanh bờ và chữ thập giữa ruộng." }
  ];

  var state = {
    activeTab: "expenses",
    selectedCategory: "fertilizer",
    filterCategory: "ALL",
    searchQuery: "",
    showQtyCalc: false,
    db: null
  };

  // ==================== TIỆN ÍCH ĐỊNH DẠNG & NGÀY THÁNG ====================
  function todayIso() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  function addDaysIso(isoStr, days) {
    if (!isoStr) return "";
    var parts = isoStr.split("-");
    if (parts.length !== 3) return isoStr;
    var dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    dt.setDate(dt.getDate() + Number(days));
    var m = String(dt.getMonth() + 1).padStart(2, "0");
    var day = String(dt.getDate()).padStart(2, "0");
    return dt.getFullYear() + "-" + m + "-" + day;
  }

  function diffDaysFromToday(isoStr) {
    if (!isoStr) return null;
    var p = isoStr.split("-");
    if (p.length !== 3) return null;
    var target = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    var now = new Date();
    var todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((todayMid.getTime() - target.getTime()) / 86400000);
  }

  function fmtDateVi(isoStr) {
    if (!isoStr) return "—";
    var p = isoStr.split("-");
    if (p.length !== 3) return isoStr;
    return p[2] + "/" + p[1] + "/" + p[0];
  }

  function fmtMoney(n) {
    var num = Math.round(Number(n) || 0);
    return num.toLocaleString("vi-VN") + " đ";
  }

  function fmtNum(n) {
    var num = Number(n) || 0;
    return num.toLocaleString("vi-VN");
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(msg) {
    var el = document.getElementById("toastEl");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(window._muaVuToastTimer);
    window._muaVuToastTimer = setTimeout(function () {
      el.classList.remove("show");
    }, 2600);
  }

  // ==================== DỮ LIỆU MẶC ĐỊNH MẪU THỰC TẾ ====================
  function createDefaultDb() {
    var s1Sowing = addDaysIso(todayIso(), -24); // Đang ở 24 ngày sau sạ (Đẻ nhánh)
    return {
      currentSeasonId: "s_dongxuan",
      seasons: [
        {
          id: "s_dongxuan",
          name: "Vụ Đông Xuân 2026 - 2027",
          variety: "Đài Thơm 8",
          area: 10,
          areaUnit: "Công (1.300m²)",
          sowingDate: s1Sowing,
          growthDays: 93,
          seedRate: 12,
          harvestKg: 0,
          sellPrice: 8200,
          otherIncome: 0,
          completedTasks: { "m1": true, "m2": true, "m3": true, "m4": true, "m5": true, "m6": true, "m7": true },
          landChecks: { "lc1": true, "lc2": true, "lc3": true, "lc4": true, "lc5": true },
          expenses: [
            { id: "e1", category: "land", date: addDaysIso(s1Sowing, -9), title: "Cày xới, trục trạc & trang phẳng mặt ruộng", qty: 10, unit: "Công", unitPrice: 280000, amount: 2800000, note: "Xới sâu 12-15cm, trang phẳng mặt ruộng và đánh rãnh thoát phèn." },
            { id: "e2", category: "land", date: addDaysIso(s1Sowing, -3), title: "Vôi nông nghiệp + Nấm Trichoderma xử lý rạ", qty: 10, unit: "Công", unitPrice: 75000, amount: 750000, note: "25kg vôi/công + phun Trichoderma ngừa ngộ độc hữu cơ." },
            { id: "e3", category: "seeds", date: s1Sowing, title: "Lúa giống xác nhận Đài Thơm 8 (12 kg/công)", qty: 120, unit: "Kg", unitPrice: 18500, amount: 2220000, note: "Ngâm 24h, ủ 36h nứt nanh đều trước khi sạ." },
            { id: "e4", category: "pesticide", date: addDaysIso(s1Sowing, 2), title: "Thuốc trừ cỏ tiền nảy mầm + Thuốc ốc bươu vàng", qty: 10, unit: "Công", unitPrice: 95000, amount: 950000, note: "Phun khi mặt bùn đủ ẩm, giữ nước láng mặt sau 3 ngày." },
            { id: "e5", category: "fertilizer", date: addDaysIso(s1Sowing, 8), title: "Phân Đợt 1 (50kg Urea + 30kg DAP)", qty: 80, unit: "Kg", unitPrice: 14500, amount: 1160000, note: "Bón nhử rễ lúc lá lúa khô sương buổi sáng." },
            { id: "e6", category: "fertilizer", date: addDaysIso(s1Sowing, 20), title: "Phân Đợt 2 thúc đẻ nhánh (Urea + DAP + NPK)", qty: 140, unit: "Kg", unitPrice: 15200, amount: 2128000, note: "Chuẩn bị rút cạn nước phơi ruộng lúc 28 NSS." }
          ]
        },
        {
          id: "s_hethu",
          name: "Vụ Hè Thu 2026 (Đã thu hoạch)",
          variety: "OM18",
          area: 10,
          areaUnit: "Công (1.300m²)",
          sowingDate: "2026-05-15",
          growthDays: 94,
          seedRate: 12,
          harvestKg: 9850,
          sellPrice: 8100,
          otherIncome: 0,
          completedTasks: { "m1": true, "m2": true, "m3": true, "m4": true, "m5": true, "m6": true, "m7": true, "m8": true, "m9": true, "m10": true, "m11": true },
          landChecks: { "lc1": true, "lc2": true, "lc3": true, "lc4": true, "lc5": true },
          expenses: [
            { id: "h1", category: "land", date: "2026-05-06", title: "Làm đất trọn gói + Bón vôi đầu vụ", qty: 10, unit: "Công", unitPrice: 340000, amount: 3400000, note: "" },
            { id: "h2", category: "seeds", date: "2026-05-15", title: "Giống lúa xác nhận OM18", qty: 120, unit: "Kg", unitPrice: 18000, amount: 2160000, note: "" },
            { id: "h3", category: "fertilizer", date: "2026-06-25", title: "Tổng phân bón 3 đợt (Urea, DAP, NPK, Kali)", qty: 320, unit: "Kg", unitPrice: 14800, amount: 4736000, note: "" },
            { id: "h4", category: "pesticide", date: "2026-07-18", title: "Thuốc BVTV cả vụ + 2 cử trổ bằng Drone", qty: 10, unit: "Công", unitPrice: 460000, amount: 4600000, note: "" },
            { id: "h5", category: "other", date: "2026-08-17", title: "Thuê máy gặt đập liên hợp + Bơm nước cả vụ", qty: 10, unit: "Công", unitPrice: 380000, amount: 3800000, note: "" }
          ]
        }
      ]
    };
  }

  function loadDb() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.seasons) && parsed.seasons.length > 0) {
          state.db = parsed;
          return;
        }
      }
    } catch (e) {}
    state.db = createDefaultDb();
    saveDb();
  }

  function saveDb() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.db));
    } catch (e) {}
  }

  function getCurrentSeason() {
    var list = state.db.seasons;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === state.db.currentSeasonId) return list[i];
    }
    state.db.currentSeasonId = list[0].id;
    return list[0];
  }

  // ==================== TÍNH TOÁN CHỈ SỐ VỤ MÙA ====================
  function computeSeasonStats(season) {
    var area = Math.max(0.1, Number(season.area) || 1);
    var totalCost = 0;
    var byCat = { land: 0, seeds: 0, fertilizer: 0, pesticide: 0, other: 0 };

    (season.expenses || []).forEach(function (ex) {
      var amt = Math.round(Number(ex.amount) || 0);
      totalCost += amt;
      var c = byCat.hasOwnProperty(ex.category) ? ex.category : "other";
      byCat[c] += amt;
    });

    var harvestKg = Math.max(0, Number(season.harvestKg) || 0);
    var sellPrice = Math.max(0, Number(season.sellPrice) || 0);
    var otherIncome = Math.max(0, Number(season.otherIncome) || 0);
    var totalRevenue = Math.round(harvestKg * sellPrice + otherIncome);
    var profit = totalRevenue - totalCost;

    var nss = diffDaysFromToday(season.sowingDate);
    var growthDays = Number(season.growthDays) || 93;
    var expectedHarvestDate = addDaysIso(season.sowingDate, growthDays);

    var stageName = "Chưa đặt ngày sạ";
    var nextAction = "Cập nhật ngày xuống giống để xem lịch tự động.";
    if (nss !== null) {
      if (nss < 0) {
        stageName = "Chuẩn bị làm đất (" + Math.abs(nss) + " ngày nữa sạ)";
        nextAction = "Vệ sinh đồng ruộng, bón vôi, trang phẳng và ngâm ủ giống.";
      } else if (nss <= 6) {
        stageName = "Mới sạ (" + nss + " ngày sau sạ)";
        nextAction = "Giữ ẩm mặt ruộng, phun cỏ tiền nảy mầm & trừ ốc bươu vàng.";
      } else if (nss <= 14) {
        stageName = "Giai đoạn Mạ (" + nss + " NSS)";
        nextAction = "Bón phân Đợt 1 nhử rễ (7-10 NSS), theo dõi bọ trĩ (bù lạch).";
      } else if (nss <= 27) {
        stageName = "Đẻ nhánh (" + nss + " NSS)";
        nextAction = "Bón phân Đợt 2 (18-22 NSS), thăm đồng ngừa sâu cuốn lá & đạo ôn.";
      } else if (nss <= 37) {
        stageName = "Cuối đẻ nhánh (" + nss + " NSS)";
        nextAction = "Rút cạn nước phơi ruộng 5-7 ngày cho rễ ăn sâu, cứng cây.";
      } else if (nss <= 52) {
        stageName = "Làm đòng (" + nss + " NSS)";
        nextAction = "Xé bẹ kiểm tra tim đèn 1-2mm để bón phân Đón đòng (40-45 NSS).";
      } else if (nss <= 72) {
        stageName = "Trổ bông - Ngậm sữa (" + nss + " NSS)";
        nextAction = "Phun 2 cử ngừa Đạo ôn cổ bông + Lem lép hạt lúc trổ lẹt xẹt & trổ đều.";
      } else if (nss < growthDays) {
        stageName = "Chín sáp - Chờ gặt (" + nss + " NSS)";
        nextAction = "Rút cạn nước trước ngày gặt 10 ngày để đất khô ráo dễ thu hoạch.";
      } else {
        stageName = harvestKg > 0 ? "Đã thu hoạch xong" : "Đến kỳ thu hoạch (" + nss + " NSS)";
        nextAction = harvestKg > 0 ? "Đã chốt sản lượng & lợi nhuận vụ mùa." : "Bấm 'Nhập sản lượng bán' trên thẻ Tiền Bán Lúa để tính lời/lỗ.";
      }
    }

    // Đếm tiến độ lịch
    var totalTasks = SCHEDULE_TEMPLATE.length;
    var doneTasks = 0;
    var completedMap = season.completedTasks || {};
    SCHEDULE_TEMPLATE.forEach(function (m) {
      if (completedMap[m.id]) doneTasks++;
    });

    return {
      area: area,
      totalCost: totalCost,
      costPerArea: Math.round(totalCost / area),
      byCat: byCat,
      harvestKg: harvestKg,
      sellPrice: sellPrice,
      totalRevenue: totalRevenue,
      profit: profit,
      profitPerArea: Math.round(profit / area),
      yieldPerArea: harvestKg > 0 ? (harvestKg / area).toFixed(0) : 0,
      costPerKg: harvestKg > 0 ? Math.round(totalCost / harvestKg) : 0,
      nss: nss,
      growthDays: growthDays,
      expectedHarvestDate: expectedHarvestDate,
      stageName: stageName,
      nextAction: nextAction,
      doneTasks: doneTasks,
      totalTasks: totalTasks
    };
  }

  // ==================== RENDER GIAO DIỆN CHÍNH ====================
  function renderAll() {
    var season = getCurrentSeason();
    var st = computeSeasonStats(season);

    // 1. Dropdown danh sách vụ mùa
    var sel = document.getElementById("seasonSelect");
    sel.innerHTML = state.db.seasons.map(function (s) {
      var selected = s.id === season.id ? " selected" : "";
      return '<option value="' + esc(s.id) + '"' + selected + '>🌾 ' + esc(s.name) + ' (' + esc(s.area) + ' công)</option>';
    }).join("");

    // 2. Dải thông tin vụ mùa & Gợi ý việc hôm nay
    var strip = document.getElementById("seasonMetaStrip");
    strip.innerHTML =
      '<div class="meta-tags">' +
        '<span class="meta-pill">🌱 Giống: <b>' + esc(season.variety || "Lúa") + '</b></span>' +
        '<span class="meta-pill">📐 Diện tích: <b>' + fmtNum(season.area) + ' ' + esc(season.areaUnit || "Công") + '</b></span>' +
        '<span class="meta-pill">📅 Ngày sạ: <b>' + fmtDateVi(season.sowingDate) + '</b></span>' +
        '<span class="meta-pill">🌾 Dự kiến gặt: <b>' + fmtDateVi(st.expectedHarvestDate) + '</b></span>' +
      '</div>' +
      '<div class="stage-callout">💡 ' + esc(st.nextAction) + '</div>';

    // 3. 4 Thẻ KPI lớn
    var profitClass = st.totalRevenue > 0 ? (st.profit >= 0 ? "profit-pos" : "profit-neg") : "";
    var ageText = st.nss === null ? "—" : (st.nss < 0 ? ("Còn " + Math.abs(st.nss) + " ngày sạ") : (st.nss + " ngày (NSS)"));
    var revSub = st.harvestKg > 0
      ? (fmtNum(st.harvestKg) + " kg × " + fmtNum(st.sellPrice) + " đ (" + st.yieldPerArea + " kg/công)")
      : "Chưa nhập sản lượng thu hoạch";
    var profitValText = st.totalRevenue > 0 ? ((st.profit >= 0 ? "+" : "") + fmtMoney(st.profit)) : "Chờ thu hoạch";
    var profitSubText = st.totalRevenue > 0
      ? ((st.profit >= 0 ? "Lời " : "Lỗ ") + fmtMoney(Math.abs(st.profitPerArea)) + " / công • Giá vốn: " + fmtNum(st.costPerKg) + " đ/kg")
      : "Nhập tiền bán lúa để xem lãi ròng";

    document.getElementById("kpiGrid").innerHTML =
      '<div class="kpi-card age">' +
        '<div class="kpi-label"><span>🌱 TUỔI LÚA HÔM NAY</span></div>' +
        '<div class="kpi-value">' + esc(ageText) + '</div>' +
        '<div class="kpi-sub">' + esc(st.stageName) + '</div>' +
      '</div>' +
      '<div class="kpi-card cost">' +
        '<div class="kpi-label"><span>💸 TỔNG CHI PHÍ</span><span>' + (season.expenses || []).length + ' khoản</span></div>' +
        '<div class="kpi-value">' + fmtMoney(st.totalCost) + '</div>' +
        '<div class="kpi-sub">Bình quân: <b>' + fmtMoney(st.costPerArea) + '</b> / công</div>' +
      '</div>' +
      '<div class="kpi-card revenue">' +
        '<div class="kpi-label"><span>💰 TIỀN BÁN LÚA</span><button class="kpi-edit-link no-print" onclick="MuaVuApp.openHarvestModal()">✏️ Nhập thu hoạch</button></div>' +
        '<div class="kpi-value">' + fmtMoney(st.totalRevenue) + '</div>' +
        '<div class="kpi-sub">' + esc(revSub) + '</div>' +
      '</div>' +
      '<div class="kpi-card ' + profitClass + '">' +
        '<div class="kpi-label"><span>📈 LỢI NHUẬN (THU - CHI)</span></div>' +
        '<div class="kpi-value">' + esc(profitValText) + '</div>' +
        '<div class="kpi-sub">' + esc(profitSubText) + '</div>' +
      '</div>';

    // 4. Cập nhật huy hiệu trên 3 Tab
    document.getElementById("badgeExpenseCount").textContent = (season.expenses || []).length;
    document.getElementById("badgeScheduleCount").textContent = st.doneTasks + "/" + st.totalTasks;

    ["expenses", "schedule", "guide"].forEach(function (t) {
      var btn = document.getElementById("tabBtn_" + t);
      if (btn) btn.classList.toggle("active", state.activeTab === t);
    });

    // 5. Render nội dung Tab hiện tại
    var container = document.getElementById("tabContent");
    if (state.activeTab === "expenses") {
      container.innerHTML = renderExpensesTab(season, st);
    } else if (state.activeTab === "schedule") {
      container.innerHTML = renderScheduleTab(season, st);
    } else {
      container.innerHTML = renderGuideTab(season, st);
    }
  }

  // ==================== TAB 1: SỔ CHI PHÍ ĐƠN GIẢN ====================
  function renderExpensesTab(season, st) {
    var html = "";

    // Khung ghi chi phí nhanh ngay trên đầu
    html += '<section class="card no-print">';
    html += '  <div class="card-header">';
    html += '    <div class="card-title">➕ Ghi Chi Phí Mới (Chọn nhóm ➔ Bấm gợi ý hoặc tự nhập)</div>';
    html += '    <button type="button" class="btn-secondary" onclick="MuaVuApp.toggleQtyCalc()">' +
                   (state.showQtyCalc ? "Ẩn ô Số lượng × Đơn giá" : "🧮 Tính từ Số lượng × Đơn giá") +
                 '</button>';
    html += '  </div>';

    // 5 nút nhóm chi phí
    html += '  <div class="cat-selector">';
    Object.keys(CATEGORIES).forEach(function (k) {
      var c = CATEGORIES[k];
      var act = state.selectedCategory === k ? " active" : "";
      html += '<button type="button" class="cat-chip' + act + '" onclick="MuaVuApp.selectCategory(\'' + k + '\')">' +
                '<span>' + c.icon + '</span><span>' + esc(c.name) + '</span>' +
              '</button>';
    });
    html += '  </div>';

    // Gợi ý nhanh 1 chạm theo nhóm đang chọn
    var presets = QUICK_PRESETS[state.selectedCategory] || [];
    if (presets.length > 0) {
      html += '  <div class="quick-presets">';
      html += '    <span class="preset-label">⚡ Điền nhanh:</span>';
      presets.forEach(function (p, idx) {
        html += '<button type="button" class="preset-btn" onclick="MuaVuApp.applyPreset(' + idx + ')">+ ' + esc(p.label) + '</button>';
      });
      html += '  </div>';
    }

    // Dòng nhập chính: Nội dung | Số tiền | Ngày | Lưu
    html += '  <form onsubmit="MuaVuApp.submitQuickExpense(event)">';
    html += '    <div class="expense-form-grid">';
    html += '      <div class="form-group full-mobile">';
    html += '        <label for="inpExpTitle">Tên khoản chi *</label>';
    html += '        <input id="inpExpTitle" class="input-ctrl" type="text" placeholder="VD: Mua phân Urea + DAP đợt 1..." required />';
    html += '      </div>';
    html += '      <div class="form-group">';
    html += '        <label for="inpExpAmount">Số tiền (VNĐ) *</label>';
    html += '        <input id="inpExpAmount" class="input-ctrl" type="number" min="0" step="1000" placeholder="VD: 1200000" required />';
    html += '      </div>';
    html += '      <div class="form-group">';
    html += '        <label for="inpExpDate">Ngày chi</label>';
    html += '        <input id="inpExpDate" class="input-ctrl" type="date" value="' + todayIso() + '" />';
    html += '      </div>';
    html += '      <button type="submit" class="btn-primary full-mobile">💾 Lưu chi phí</button>';
    html += '    </div>';

    // Dòng mở rộng: Số lượng x Đơn giá + Ghi chú cách sử dụng
    var detailStyle = state.showQtyCalc ? "" : ' style="grid-template-columns: 1fr;"';
    html += '    <div class="calc-detail-row"' + detailStyle + '>';
    if (state.showQtyCalc) {
      html += '      <div class="form-group">';
      html += '        <label for="inpExpQty">Số lượng</label>';
      html += '        <input id="inpExpQty" class="input-ctrl" type="number" min="0" step="0.1" placeholder="VD: 80" oninput="MuaVuApp.recalcQuickAmount()" />';
      html += '      </div>';
      html += '      <div class="form-group">';
      html += '        <label for="inpExpUnit">Đơn vị</label>';
      html += '        <input id="inpExpUnit" class="input-ctrl" type="text" placeholder="Kg / Công / Bình" />';
      html += '      </div>';
      html += '      <div class="form-group">';
      html += '        <label for="inpExpPrice">Đơn giá (đ)</label>';
      html += '        <input id="inpExpPrice" class="input-ctrl" type="number" min="0" step="500" placeholder="VD: 15000" oninput="MuaVuApp.recalcQuickAmount()" />';
      html += '      </div>';
    }
    html += '      <div class="form-group">';
    html += '        <label for="inpExpNote">Ghi chú liều lượng / cách sử dụng (tùy chọn)</label>';
    html += '        <input id="inpExpNote" class="input-ctrl" type="text" placeholder="VD: Bón 5kg Urea + 3kg DAP/công lúc lá khô sương..." />';
    html += '      </div>';
    html += '    </div>';
    html += '  </form>';
    html += '</section>';

    // Khung Tỷ trọng & Danh sách chi phí
    html += '<section class="card">';
    html += '  <div class="card-header">';
    html += '    <div class="card-title">📋 Danh Sách Chi Phí Đã Ghi</div>';
    html += '    <input class="input-ctrl no-print" style="max-width:240px;padding:6px 11px;font-size:13.5px;" type="search" placeholder="🔍 Tìm tên phân, thuốc..." value="' + esc(state.searchQuery) + '" oninput="MuaVuApp.onSearchExpense(this.value)" />';
    html += '  </div>';

    // Thanh màu tỷ trọng chi phí
    if (st.totalCost > 0) {
      html += '  <div class="breakdown-bar" title="Tỷ trọng chi phí">';
      Object.keys(CATEGORIES).forEach(function (k) {
        var amt = st.byCat[k] || 0;
        if (amt > 0) {
          var pct = ((amt / st.totalCost) * 100).toFixed(1);
          html += '<div style="width:' + pct + '%;background:' + CATEGORIES[k].color + ';" title="' + esc(CATEGORIES[k].name) + ': ' + fmtMoney(amt) + ' (' + pct + '%)"></div>';
        }
      });
      html += '  </div>';
    }

    // Các nút lọc theo nhóm kèm tổng tiền từng nhóm
    html += '  <div class="breakdown-legend">';
    html += '    <button class="filter-pill' + (state.filterCategory === "ALL" ? " active" : "") + '" onclick="MuaVuApp.setFilterCategory(\'ALL\')">Tất cả: ' + fmtMoney(st.totalCost) + '</button>';
    Object.keys(CATEGORIES).forEach(function (k) {
      var c = CATEGORIES[k];
      var amt = st.byCat[k] || 0;
      var act = state.filterCategory === k ? " active" : "";
      html += '  <button class="filter-pill' + act + '" onclick="MuaVuApp.setFilterCategory(\'' + k + '\')">' +
                '<span class="dot" style="background:' + c.color + '"></span>' +
                esc(c.name) + ': <b>' + fmtMoney(amt) + '</b>' +
              '</button>';
    });
    html += '  </div>';

    // Lọc & sắp xếp danh sách khoản chi (mới nhất lên đầu)
    var q = state.searchQuery.trim().toLowerCase();
    var list = (season.expenses || []).filter(function (ex) {
      if (state.filterCategory !== "ALL" && ex.category !== state.filterCategory) return false;
      if (q) {
        var hay = ((ex.title || "") + " " + (ex.note || "")).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    }).slice().sort(function (a, b) {
      return String(b.date || "").localeCompare(String(a.date || ""));
    });

    if (list.length === 0) {
      html += '<div class="empty-state">Chưa có khoản chi phí nào phù hợp. Hãy nhập khoản chi mới ở khung phía trên!</div>';
    } else {
      html += '<div class="expense-list">';
      list.forEach(function (ex) {
        var cat = CATEGORIES[ex.category] || CATEGORIES.other;
        var qtyInfo = (Number(ex.qty) > 0 && Number(ex.unitPrice) > 0)
          ? (' • ' + fmtNum(ex.qty) + ' ' + esc(ex.unit || "") + ' × ' + fmtNum(ex.unitPrice) + ' đ')
          : '';
        html += '<div class="expense-item">';
        html += '  <div class="exp-left">';
        html += '    <div class="exp-icon" style="background:' + cat.bg + ';color:' + cat.color + ';">' + cat.icon + '</div>';
        html += '    <div style="min-width:0;flex:1;">';
        html += '      <div class="exp-title">' + esc(ex.title) + '</div>';
        html += '      <div class="exp-meta">' + esc(cat.name) + ' • Ngày ' + fmtDateVi(ex.date) + qtyInfo + '</div>';
        if (ex.note) {
          html += '    <div class="exp-note">📌 ' + esc(ex.note) + '</div>';
        }
        html += '    </div>';
        html += '  </div>';
        html += '  <div class="exp-right">';
        html += '    <div class="exp-amount">' + fmtMoney(ex.amount) + '</div>';
        html += '    <div class="exp-actions no-print">';
        html += '      <button class="icon-btn" onclick="MuaVuApp.openEditExpenseModal(\'' + esc(ex.id) + '\')">Sửa</button>';
        html += '      <button class="icon-btn del" onclick="MuaVuApp.deleteExpense(\'' + esc(ex.id) + '\')">Xóa</button>';
        html += '    </div>';
        html += '  </div>';
        html += '</div>';
      });
      html += '</div>';
    }

    html += '</section>';
    return html;
  }

  // ==================== TAB 2: LỊCH VIỆC CẦN LÀM TỰ ĐỘNG ====================
  function renderScheduleTab(season, st) {
    var completed = season.completedTasks || {};
    var html = '<section class="card">';
    html += '  <div class="card-header">';
    html += '    <div>';
    html += '      <div class="card-title">📅 Lịch Canh Tác Tự Động Theo Ngày Sạ (' + fmtDateVi(season.sowingDate) + ')</div>';
    html += '      <div style="font-size:13.5px;color:#5B6B79;margin-top:2px;">Tích vào ô vuông khi hoàn thành công việc, hoặc bấm <b>+ Ghi chi phí</b> để lưu tiền ngay.</div>';
    html += '    </div>';
    html += '    <div class="meta-pill">Đã xong: <b>' + st.doneTasks + ' / ' + st.totalTasks + ' việc</b></div>';
    html += '  </div>';

    // Tìm mốc gần tuổi lúa hôm nay nhất chưa hoàn thành
    var activeId = null;
    if (st.nss !== null) {
      for (var i = 0; i < SCHEDULE_TEMPLATE.length; i++) {
        var m = SCHEDULE_TEMPLATE[i];
        var off = m.offset === null ? st.growthDays : m.offset;
        if (!completed[m.id] && off >= st.nss - 5) {
          activeId = m.id;
          break;
        }
      }
    }

    html += '  <div class="timeline-list">';
    SCHEDULE_TEMPLATE.forEach(function (m) {
      var off = m.offset === null ? st.growthDays : m.offset;
      var targetDate = addDaysIso(season.sowingDate, off);
      var isDone = !!completed[m.id];
      var isCurrent = m.id === activeId;
      var offLabel = off < 0 ? ("Trước sạ " + Math.abs(off) + " ngày") : (off === 0 ? "Ngày xuống giống" : ("Sau sạ " + off + " ngày"));
      var cat = CATEGORIES[m.cat] || CATEGORIES.other;

      html += '<div class="timeline-item' + (isDone ? " done" : "") + (isCurrent ? " current" : "") + '">';
      html += '  <div class="tl-left">';
      html += '    <input type="checkbox" class="tl-check" ' + (isDone ? "checked" : "") + ' onchange="MuaVuApp.toggleScheduleTask(\'' + m.id + '\')" title="Đánh dấu đã hoàn thành" />';
      html += '    <div>';
      html += '      <span class="tl-date-badge">' + (isCurrent ? "📍 Sắp tới • " : "") + fmtDateVi(targetDate) + ' (' + offLabel + ')</span>';
      html += '      <div class="tl-title">' + cat.icon + ' ' + esc(m.title) + '</div>';
      html += '      <div class="tl-desc">' + esc(m.desc) + '</div>';
      html += '    </div>';
      html += '  </div>';
      html += '  <div class="no-print" style="flex-shrink:0;">';
      html += '    <button class="btn-secondary" onclick="MuaVuApp.prefillExpenseFromSchedule(\'' + m.id + '\')">+ Ghi chi phí</button>';
      html += '  </div>';
      html += '</div>';
    });
    html += '  </div>';
    html += '</section>';
    return html;
  }

  // ==================== TAB 3: TÍNH NHANH GIỐNG • PHÂN • THUỐC • LÀM ĐẤT ====================
  function renderGuideTab(season, st) {
    var area = st.area;
    var seedRate = Number(season.seedRate) || 12;
    var totalSeedKg = Math.round(area * seedRate);
    var html = "";

    html += '<div class="guide-grid-2">';

    // HỘP 1: TÍNH LƯỢNG GIỐNG & CÁCH NGÂM Ủ
    var matchedVar = null;
    VARIETY_LIBRARY.forEach(function (v) {
      if ((season.variety || "").toLowerCase().indexOf(v.name.toLowerCase()) !== -1) matchedVar = v;
    });

    html += '<section class="card">';
    html += '  <div class="card-header">';
    html += '    <div class="card-title">🌱 1. Lượng Giống & Ngâm Ủ (' + fmtNum(area) + ' công)</div>';
    html += '    <button class="btn-secondary no-print" onclick="MuaVuApp.quickGoExpense(\'seeds\', \'Mua lúa giống ' + esc(season.variety) + '\', ' + totalSeedKg + ', \'Kg\', 18500, \'Ngâm 24h, ủ ấm 36h nứt nanh đều.\')">+ Ghi chi phí giống</button>';
    html += '  </div>';
    html += '  <div class="calc-highlight">';
    html += '    <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">';
    html += '      <div>Định mức sạ: <input type="number" min="4" max="30" step="0.5" value="' + seedRate + '" style="width:68px;padding:3px 7px;border-radius:6px;border:1px solid #15803D;font-weight:700;" onchange="MuaVuApp.updateSeedRate(this.value)" /> <b>kg / công</b></div>';
    html += '      <div style="font-size:18px;font-weight:800;">👉 Cần mua: ' + fmtNum(totalSeedKg) + ' Kg giống</div>';
    html += '    </div>';
    html += '  </div>';
    if (matchedVar) {
      html += '  <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;padding:9px 12px;font-size:13.5px;color:#1E3A8A;margin-bottom:10px;">';
      html += '    <b>Đặc tính giống ' + esc(matchedVar.name) + ' (~' + matchedVar.days + ' ngày):</b> ' + esc(matchedVar.note);
      html += '  </div>';
    }
    html += '  <div class="bullet-box">';
    html += '    <div><b>Bước 1 (Xử lý & Ngâm 24h):</b> Phơi nhẹ nắng 2h, đãi sạch hạt lửng bằng nước muối loãng, ngâm nước sạch 24 giờ (cứ 8 giờ thay nước rửa chua 1 lần).</div>';
    html += '    <div><b>Bước 2 (Ủ ấm 30 – 36h):</b> Vớt ra xả sạch nhớt, ủ thoáng ấm. Sau 18h đảo đều, vẩy nước ấm nếu khô đến khi hạt <b>nứt nanh trắng (u mắt cóc)</b> rễ dài bằng nửa hạt.</div>';
    html += '    <div><b>Bước 3 (Sạ thưa):</b> Sạ thưa 10–12 kg/công giúp cây mập, ít sâu bệnh, giảm 30% chi phí phân thuốc.</div>';
    html += '  </div>';
    html += '</section>';

    // HỘP 2: TÍNH NƯỚC PHA THUỐC & THỨ TỰ PHA 5 BƯỚC
    var spray25LMin = Math.round(area * 1.6);
    var spray25LMax = Math.round(area * 2);
    var drum200L = (area / 4.5).toFixed(1);
    var droneLiters = Math.round(area * 2.8);

    html += '<section class="card">';
    html += '  <div class="card-header">';
    html += '    <div class="card-title">💊 2. Pha Thuốc BVTV Cho ' + fmtNum(area) + ' Công</div>';
    html += '    <button class="btn-secondary no-print" onclick="MuaVuApp.selectCategory(\'pesticide\');MuaVuApp.setTab(\'expenses\')">+ Ghi cử thuốc</button>';
    html += '  </div>';
    html += '  <div class="calc-highlight" style="background:#FFF1F2;border-color:#FECDD3;color:#881337;">';
    html += '    <div>• Phun <b>Bình máy 25 Lít</b>: Cần pha <b>' + spray25LMin + ' – ' + spray25LMax + ' bình</b> (' + (spray25LMin * 25) + '–' + (spray25LMax * 25) + ' lít nước).</div>';
    html += '    <div>• Phun <b>Phuy 200 Lít</b>: Cần pha <b>' + drum200L + ' phuy</b>.</div>';
    html += '    <div>• Phun <b>Máy bay Drone</b>: Pha tổng <b>' + droneLiters + ' lít nước</b> (giữ đúng lượng thuốc theo diện tích).</div>';
    html += '  </div>';
    html += '  <div style="font-size:13.5px;font-weight:700;color:#0F172A;">⚗️ Thứ tự pha nhiều loại thuốc vào bình (không bị vón cục, mất tác dụng):</div>';
    html += '  <div class="step-pills">';
    html += '    <span class="mix-step">1. Thuốc Bột / Cốm (WP, WG)</span>';
    html += '    <span class="mix-step">➔ 2. Thuốc Sữa (SC)</span>';
    html += '    <span class="mix-step">➔ 3. Dung dịch Nước (SL)</span>';
    html += '    <span class="mix-step">➔ 4. Nhũ Dầu (EC, OD)</span>';
    html += '    <span class="mix-step">➔ 5. Phân bón lá</span>';
    html += '  </div>';
    html += '  <div class="bullet-box">';
    html += '    <div>• Cho sẵn 1/2 bình nước sạch, đổ từng loại theo đúng thứ tự trên và khuấy tan hết mới cho loại kế tiếp.</div>';
    html += '    <div>• <b>2 cử quan trọng nhất:</b> Phun ngừa <i>Đạo ôn cổ bông + Lem lép hạt</i> lúc <b>Trổ lẹt xẹt (5%)</b> và <b>Trổ đều (85%)</b> vào sáng sớm hoặc chiều mát.</div>';
    html += '  </div>';
    html += '</section>';

    html += '</div>'; // end guide-grid-2

    // HỘP 3: BẢNG CHIA PHÂN BÓN CẢ VỤ TỰ NHÂN THEO SỐ CÔNG
    var sumU = 0, sumD = 0, sumN = 0, sumK = 0;
    html += '<section class="card">';
    html += '  <div class="card-header">';
    html += '    <div class="card-title">🧪 3. Bảng Tính Lượng Phân Bón Cả Vụ Cho ' + fmtNum(area) + ' ' + esc(season.areaUnit || "Công") + '</div>';
    html += '    <span style="font-size:13px;color:#5B6B79;">(Tự động nhân theo diện tích vụ đang chọn • 1 bao = 50 kg)</span>';
    html += '  </div>';
    html += '  <div style="overflow-x:auto;">';
    html += '    <table class="simple-table">';
    html += '      <thead><tr><th>Đợt bón & Thời điểm</th><th>Urea (Đạm)</th><th>DAP</th><th>NPK</th><th>Kali (KCl)</th><th>Lưu ý ngắn gọn</th><th class="no-print">Ghi sổ</th></tr></thead>';
    html += '      <tbody>';
    FERT_PLAN.forEach(function (fp) {
      var u = Math.round(fp.urea * area);
      var d = Math.round(fp.dap * area);
      var n = Math.round(fp.npk * area);
      var k = Math.round(fp.kali * area);
      var tot = u + d + n + k;
      sumU += u; sumD += d; sumN += n; sumK += k;

      var descParts = [];
      if (u) descParts.push(u + "kg Urea");
      if (d) descParts.push(d + "kg DAP");
      if (n) descParts.push(n + "kg NPK");
      if (k) descParts.push(k + "kg Kali");
      var autoTitle = "Phân " + fp.stage.split("•")[0].trim() + " (" + descParts.join(" + ") + ")";

      html += '<tr>';
      html += '  <td><b>' + esc(fp.stage) + '</b></td>';
      html += '  <td>' + (u ? ('<b>' + u + ' kg</b>') : '—') + '</td>';
      html += '  <td>' + (d ? ('<b>' + d + ' kg</b>') : '—') + '</td>';
      html += '  <td>' + (n ? ('<b>' + n + ' kg</b>') : '—') + '</td>';
      html += '  <td>' + (k ? ('<b>' + k + ' kg</b>') : '—') + '</td>';
      html += '  <td style="text-align:left;font-size:13px;color:#334155;">' + esc(fp.tip) + '</td>';
      html += '  <td class="no-print"><button class="icon-btn" onclick="MuaVuApp.quickGoExpense(\'fertilizer\', \'' + esc(autoTitle) + '\', ' + tot + ', \'Kg\', 14800, \'' + esc(fp.tip) + '\')">+ Ghi</button></td>';
      html += '</tr>';
    });
    html += '      <tr class="total-row">';
    html += '        <td>TỔNG CẢ VỤ (' + fmtNum(area) + ' công)</td>';
    html += '        <td>' + sumU + ' kg (' + (sumU / 50).toFixed(1) + ' bao)</td>';
    html += '        <td>' + sumD + ' kg (' + (sumD / 50).toFixed(1) + ' bao)</td>';
    html += '        <td>' + sumN + ' kg (' + (sumN / 50).toFixed(1) + ' bao)</td>';
    html += '        <td>' + sumK + ' kg (' + (sumK / 50).toFixed(1) + ' bao)</td>';
    html += '        <td colspan="2" style="text-align:left;">Tổng cộng: ' + fmtNum(sumU + sumD + sumN + sumK) + ' kg phân các loại</td>';
    html += '      </tr>';
    html += '      </tbody>';
    html += '    </table>';
    html += '  </div>';
    html += '</section>';

    // HỘP 4: CHECKLIST 5 BƯỚC LÀM ĐẤT GỌN
    var lc = season.landChecks || {};
    html += '<section class="card">';
    html += '  <div class="card-header">';
    html += '    <div class="card-title">🚜 4. Checklist 5 Bước Làm Đất Chuẩn Đầu Vụ</div>';
    html += '  </div>';
    html += '  <div class="checklist-simple">';
    LAND_CHECKLIST_ITEMS.forEach(function (item) {
      var ck = lc[item.id] ? "checked" : "";
      html += '<label class="check-row">' +
                '<input type="checkbox" ' + ck + ' onchange="MuaVuApp.toggleLandCheck(\'' + item.id + '\')" />' +
                '<span style="' + (ck ? "text-decoration:line-through;color:#64748B;" : "") + '">' + esc(item.text) + '</span>' +
              '</label>';
    });
    html += '  </div>';
    html += '</section>';

    return html;
  }

  // ==================== CÁC THAO TÁC TƯƠNG TÁC ====================
  function setTab(tabName) {
    state.activeTab = tabName;
    renderAll();
  }

  function switchSeason(seasonId) {
    state.db.currentSeasonId = seasonId;
    saveDb();
    renderAll();
  }

  function selectCategory(catId) {
    state.selectedCategory = catId;
    renderAll();
  }

  function setFilterCategory(catId) {
    state.filterCategory = catId;
    renderAll();
  }

  function onSearchExpense(val) {
    state.searchQuery = val || "";
    renderAll();
  }

  function toggleQtyCalc() {
    state.showQtyCalc = !state.showQtyCalc;
    renderAll();
  }

  function applyPreset(idx) {
    var season = getCurrentSeason();
    var area = Math.max(1, Number(season.area) || 10);
    var presets = QUICK_PRESETS[state.selectedCategory] || [];
    var p = presets[idx];
    if (!p) return;

    state.showQtyCalc = true;
    renderAll();

    var qty = Math.round(p.perAreaQty * area * 10) / 10;
    var amt = Math.round(qty * p.price);

    document.getElementById("inpExpTitle").value = p.title;
    document.getElementById("inpExpQty").value = qty;
    document.getElementById("inpExpUnit").value = p.unit;
    document.getElementById("inpExpPrice").value = p.price;
    document.getElementById("inpExpAmount").value = amt;
    document.getElementById("inpExpNote").value = p.note || "";
    document.getElementById("inpExpAmount").focus();
  }

  function recalcQuickAmount() {
    var qEl = document.getElementById("inpExpQty");
    var pEl = document.getElementById("inpExpPrice");
    var aEl = document.getElementById("inpExpAmount");
    if (!qEl || !pEl || !aEl) return;
    var q = Number(qEl.value) || 0;
    var p = Number(pEl.value) || 0;
    if (q > 0 && p > 0) {
      aEl.value = Math.round(q * p);
    }
  }

  function submitQuickExpense(ev) {
    ev.preventDefault();
    var season = getCurrentSeason();
    var title = (document.getElementById("inpExpTitle").value || "").trim();
    var amount = Math.round(Number(document.getElementById("inpExpAmount").value) || 0);
    var date = document.getElementById("inpExpDate").value || todayIso();
    var note = (document.getElementById("inpExpNote").value || "").trim();
    var qtyEl = document.getElementById("inpExpQty");
    var unitEl = document.getElementById("inpExpUnit");
    var priceEl = document.getElementById("inpExpPrice");

    if (!title) {
      showToast("Vui lòng nhập tên khoản chi!");
      return;
    }

    var newExp = {
      id: "ex_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
      category: state.selectedCategory,
      date: date,
      title: title,
      qty: qtyEl ? (Number(qtyEl.value) || 0) : 0,
      unit: unitEl ? unitEl.value.trim() : "",
      unitPrice: priceEl ? (Number(priceEl.value) || 0) : 0,
      amount: amount,
      note: note
    };

    if (!Array.isArray(season.expenses)) season.expenses = [];
    season.expenses.unshift(newExp);
    saveDb();
    renderAll();
    showToast("✅ Đã lưu chi phí: " + fmtMoney(amount));
  }

  function deleteExpense(expId) {
    if (!confirm("Bạn có chắc muốn xóa khoản chi phí này?")) return;
    var season = getCurrentSeason();
    season.expenses = (season.expenses || []).filter(function (e) { return e.id !== expId; });
    saveDb();
    renderAll();
    showToast("Đã xóa khoản chi phí.");
  }

  function toggleScheduleTask(taskId) {
    var season = getCurrentSeason();
    if (!season.completedTasks) season.completedTasks = {};
    season.completedTasks[taskId] = !season.completedTasks[taskId];
    saveDb();
    renderAll();
  }

  function prefillExpenseFromSchedule(taskId) {
    var season = getCurrentSeason();
    var st = computeSeasonStats(season);
    var found = null;
    SCHEDULE_TEMPLATE.forEach(function (m) {
      if (m.id === taskId) found = m;
    });
    if (!found) return;

    state.selectedCategory = found.cat;
    state.activeTab = "expenses";
    renderAll();

    var off = found.offset === null ? st.growthDays : found.offset;
    document.getElementById("inpExpTitle").value = found.title;
    document.getElementById("inpExpDate").value = addDaysIso(season.sowingDate, off);
    document.getElementById("inpExpNote").value = found.desc;
    document.getElementById("inpExpAmount").focus();
    window.scrollTo({ top: 180, behavior: "smooth" });
  }

  function quickGoExpense(cat, title, qty, unit, price, note) {
    state.selectedCategory = cat;
    state.activeTab = "expenses";
    state.showQtyCalc = true;
    renderAll();

    document.getElementById("inpExpTitle").value = title;
    document.getElementById("inpExpQty").value = qty;
    document.getElementById("inpExpUnit").value = unit;
    document.getElementById("inpExpPrice").value = price;
    document.getElementById("inpExpAmount").value = Math.round(qty * price);
    document.getElementById("inpExpNote").value = note || "";
    document.getElementById("inpExpAmount").focus();
    window.scrollTo({ top: 180, behavior: "smooth" });
  }

  function updateSeedRate(val) {
    var season = getCurrentSeason();
    season.seedRate = Math.max(1, Number(val) || 12);
    saveDb();
    renderAll();
  }

  function toggleLandCheck(checkId) {
    var season = getCurrentSeason();
    if (!season.landChecks) season.landChecks = {};
    season.landChecks[checkId] = !season.landChecks[checkId];
    saveDb();
    renderAll();
  }

  function deleteCurrentSeason() {
    if (state.db.seasons.length <= 1) {
      showToast("Cần giữ lại ít nhất 1 vụ mùa trong sổ!");
      return;
    }
    var season = getCurrentSeason();
    if (!confirm('Xóa toàn bộ dữ liệu của "' + season.name + '"?')) return;
    state.db.seasons = state.db.seasons.filter(function (s) { return s.id !== season.id; });
    state.db.currentSeasonId = state.db.seasons[0].id;
    saveDb();
    renderAll();
    showToast("Đã xóa vụ mùa.");
  }

  // ==================== CÁC HỘP THOẠI MODAL ĐƠN GIẢN ====================
  function openModalHtml(html) {
    document.getElementById("modalBox").innerHTML = html;
    document.getElementById("modalBackdrop").classList.add("open");
  }

  function closeModal() {
    document.getElementById("modalBackdrop").classList.remove("open");
  }

  // Modal Tạo vụ mới hoặc Sửa thông tin vụ
  function openSeasonModal(isNew) {
    var s = isNew
      ? { name: "Vụ Hè Thu " + new Date().getFullYear(), variety: "Đài Thơm 8", area: 10, areaUnit: "Công (1.300m²)", sowingDate: todayIso(), growthDays: 93, seedRate: 12 }
      : getCurrentSeason();

    var varOptions = VARIETY_LIBRARY.map(function (v) {
      return '<option value="' + esc(v.name) + '">';
    }).join("");

    var html =
      '<div class="modal-title">' + (isNew ? "➕ Tạo Vụ Mùa Mới" : "✏️ Sửa Thông Tin Vụ Mùa") + '</div>' +
      '<form onsubmit="MuaVuApp.saveSeasonModal(event, ' + (isNew ? "true" : "false") + ')">' +
        '<div class="form-group" style="margin-bottom:12px;">' +
          '<label>Tên vụ mùa *</label>' +
          '<input id="mdSeasonName" class="input-ctrl" type="text" value="' + esc(s.name) + '" placeholder="VD: Vụ Đông Xuân 2026 - 2027" required />' +
        '</div>' +
        '<div class="modal-grid" style="margin-bottom:12px;">' +
          '<div class="form-group">' +
            '<label>Giống lúa / Cây trồng</label>' +
            '<input id="mdSeasonVariety" list="varietyList" class="input-ctrl" type="text" value="' + esc(s.variety || "") + '" onchange="MuaVuApp.onVarietyInputChanged(this.value)" />' +
            '<datalist id="varietyList">' + varOptions + '</datalist>' +
          '</div>' +
          '<div class="form-group">' +
            '<label>Ngày xuống giống (sạ)</label>' +
            '<input id="mdSeasonDate" class="input-ctrl" type="date" value="' + esc(s.sowingDate || todayIso()) + '" required />' +
          '</div>' +
        '</div>' +
        '<div class="modal-grid" style="margin-bottom:12px;">' +
          '<div class="form-group">' +
            '<label>Diện tích canh tác *</label>' +
            '<input id="mdSeasonArea" class="input-ctrl" type="number" min="0.1" step="0.1" value="' + esc(s.area) + '" required />' +
          '</div>' +
          '<div class="form-group">' +
            '<label>Đơn vị diện tích</label>' +
            '<select id="mdSeasonUnit" class="input-ctrl">' +
              '<option value="Công (1.300m²)"' + (s.areaUnit === "Công (1.300m²)" ? " selected" : "") + '>Công tầm lớn (1.300m²)</option>' +
              '<option value="Công (1.000m²)"' + (s.areaUnit === "Công (1.000m²)" ? " selected" : "") + '>Công tầm nhỏ (1.000m²)</option>' +
              '<option value="Sào"' + (s.areaUnit === "Sào" ? " selected" : "") + '>Sào</option>' +
              '<option value="Hecta (ha)"' + (s.areaUnit === "Hecta (ha)" ? " selected" : "") + '>Hecta (10.000m²)</option>' +
            '</select>' +
          '</div>' +
        '</div>' +
        '<div class="modal-grid">' +
          '<div class="form-group">' +
            '<label>Số ngày thu hoạch dự kiến</label>' +
            '<input id="mdSeasonDays" class="input-ctrl" type="number" min="60" max="150" value="' + esc(s.growthDays || 93) + '" />' +
          '</div>' +
          '<div class="form-group">' +
            '<label>Lượng giống sạ (Kg / đơn vị)</label>' +
            '<input id="mdSeasonSeedRate" class="input-ctrl" type="number" min="1" step="0.5" value="' + esc(s.seedRate || 12) + '" />' +
          '</div>' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="btn-secondary" onclick="MuaVuApp.closeModal()">Hủy</button>' +
          '<button type="submit" class="btn-primary">' + (isNew ? "Tạo vụ mùa" : "Lưu thay đổi") + '</button>' +
        '</div>' +
      '</form>';

    openModalHtml(html);
  }

  function onVarietyInputChanged(val) {
    VARIETY_LIBRARY.forEach(function (v) {
      if (v.name.toLowerCase() === String(val || "").trim().toLowerCase()) {
        var dEl = document.getElementById("mdSeasonDays");
        var rEl = document.getElementById("mdSeasonSeedRate");
        if (dEl) dEl.value = v.days;
        if (rEl) rEl.value = v.seedRate;
      }
    });
  }

  function saveSeasonModal(ev, isNew) {
    ev.preventDefault();
    var name = document.getElementById("mdSeasonName").value.trim();
    var variety = document.getElementById("mdSeasonVariety").value.trim() || "Lúa";
    var sowingDate = document.getElementById("mdSeasonDate").value;
    var area = Math.max(0.1, Number(document.getElementById("mdSeasonArea").value) || 1);
    var areaUnit = document.getElementById("mdSeasonUnit").value;
    var growthDays = Math.max(60, Number(document.getElementById("mdSeasonDays").value) || 93);
    var seedRate = Math.max(1, Number(document.getElementById("mdSeasonSeedRate").value) || 12);

    if (isNew) {
      var newS = {
        id: "s_" + Date.now(),
        name: name,
        variety: variety,
        area: area,
        areaUnit: areaUnit,
        sowingDate: sowingDate,
        growthDays: growthDays,
        seedRate: seedRate,
        harvestKg: 0,
        sellPrice: 8200,
        otherIncome: 0,
        completedTasks: {},
        landChecks: {},
        expenses: []
      };
      state.db.seasons.unshift(newS);
      state.db.currentSeasonId = newS.id;
      showToast("🌾 Đã tạo vụ mới: " + name);
    } else {
      var cur = getCurrentSeason();
      cur.name = name;
      cur.variety = variety;
      cur.sowingDate = sowingDate;
      cur.area = area;
      cur.areaUnit = areaUnit;
      cur.growthDays = growthDays;
      cur.seedRate = seedRate;
      showToast("✅ Đã cập nhật thông tin vụ mùa!");
    }

    saveDb();
    closeModal();
    renderAll();
  }

  // Modal Nhập Sản Lượng Thu Hoạch & Giá Bán
  function openHarvestModal() {
    var s = getCurrentSeason();
    var html =
      '<div class="modal-title">💰 Nhập Sản Lượng Thu Hoạch & Tiền Bán Lúa</div>' +
      '<form onsubmit="MuaVuApp.saveHarvestModal(event)">' +
        '<div class="modal-grid" style="margin-bottom:12px;">' +
          '<div class="form-group">' +
            '<label>Tổng sản lượng lúa cân được (Kg)</label>' +
            '<input id="mdHarvKg" class="input-ctrl" type="number" min="0" step="1" value="' + esc(s.harvestKg || 0) + '" oninput="MuaVuApp.previewHarvestCalc()" required />' +
          '</div>' +
          '<div class="form-group">' +
            '<label>Giá bán lúa tươi (đ/Kg)</label>' +
            '<input id="mdHarvPrice" class="input-ctrl" type="number" min="0" step="50" value="' + esc(s.sellPrice || 8200) + '" oninput="MuaVuApp.previewHarvestCalc()" required />' +
          '</div>' +
        '</div>' +
        '<div class="form-group" style="margin-bottom:12px;">' +
          '<label>Thu nhập phụ khác nếu có (Bán rơm, hỗ trợ... VNĐ)</label>' +
          '<input id="mdHarvOther" class="input-ctrl" type="number" min="0" step="10000" value="' + esc(s.otherIncome || 0) + '" oninput="MuaVuApp.previewHarvestCalc()" />' +
        '</div>' +
        '<div id="mdHarvPreview" class="calc-highlight" style="margin-bottom:0;"></div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="btn-secondary" onclick="MuaVuApp.closeModal()">Đóng</button>' +
          '<button type="submit" class="btn-primary">💾 Lưu kết quả thu hoạch</button>' +
        '</div>' +
      '</form>';

    openModalHtml(html);
    previewHarvestCalc();
  }

  function previewHarvestCalc() {
    var s = getCurrentSeason();
    var st = computeSeasonStats(s);
    var kg = Number(document.getElementById("mdHarvKg").value) || 0;
    var pr = Number(document.getElementById("mdHarvPrice").value) || 0;
    var ot = Number(document.getElementById("mdHarvOther").value) || 0;
    var rev = Math.round(kg * pr + ot);
    var prof = rev - st.totalCost;
    var box = document.getElementById("mdHarvPreview");
    if (!box) return;
    box.innerHTML =
      '<div>• Tổng tiền thu bán lúa: <b>' + fmtMoney(rev) + '</b> (Năng suất: <b>' + (kg / st.area).toFixed(0) + ' kg/công</b>)</div>' +
      '<div>• Trừ tổng chi phí (' + fmtMoney(st.totalCost) + ') ➔ Lợi nhuận: <b style="font-size:16px;">' + (prof >= 0 ? "+" : "") + fmtMoney(prof) + '</b></div>';
  }

  function saveHarvestModal(ev) {
    ev.preventDefault();
    var s = getCurrentSeason();
    s.harvestKg = Math.max(0, Number(document.getElementById("mdHarvKg").value) || 0);
    s.sellPrice = Math.max(0, Number(document.getElementById("mdHarvPrice").value) || 0);
    s.otherIncome = Math.max(0, Number(document.getElementById("mdHarvOther").value) || 0);
    if (s.harvestKg > 0) {
      if (!s.completedTasks) s.completedTasks = {};
      s.completedTasks["m11"] = true;
    }
    saveDb();
    closeModal();
    renderAll();
    showToast("💰 Đã cập nhật doanh thu & lợi nhuận vụ mùa!");
  }

  // Modal Sửa 1 khoản chi phí
  function openEditExpenseModal(expId) {
    var s = getCurrentSeason();
    var ex = null;
    (s.expenses || []).forEach(function (item) {
      if (item.id === expId) ex = item;
    });
    if (!ex) return;

    var catOpts = Object.keys(CATEGORIES).map(function (k) {
      var c = CATEGORIES[k];
      return '<option value="' + k + '"' + (ex.category === k ? " selected" : "") + '>' + c.icon + ' ' + esc(c.name) + '</option>';
    }).join("");

    var html =
      '<div class="modal-title">✏️ Chỉnh Sửa Khoản Chi Phí</div>' +
      '<form onsubmit="MuaVuApp.saveEditExpenseModal(event, \'' + esc(ex.id) + '\')">' +
        '<div class="modal-grid" style="margin-bottom:12px;">' +
          '<div class="form-group">' +
            '<label>Nhóm chi phí</label>' +
            '<select id="mdExCat" class="input-ctrl">' + catOpts + '</select>' +
          '</div>' +
          '<div class="form-group">' +
            '<label>Ngày chi</label>' +
            '<input id="mdExDate" class="input-ctrl" type="date" value="' + esc(ex.date || todayIso()) + '" />' +
          '</div>' +
        '</div>' +
        '<div class="form-group" style="margin-bottom:12px;">' +
          '<label>Tên khoản chi *</label>' +
          '<input id="mdExTitle" class="input-ctrl" type="text" value="' + esc(ex.title) + '" required />' +
        '</div>' +
        '<div class="modal-grid" style="margin-bottom:12px;">' +
          '<div class="form-group">' +
            '<label>Số lượng (tùy chọn)</label>' +
            '<input id="mdExQty" class="input-ctrl" type="number" step="0.1" value="' + esc(ex.qty || "") + '" oninput="var q=Number(this.value)||0,p=Number(document.getElementById(\'mdExPrice\').value)||0;if(q>0&&p>0)document.getElementById(\'mdExAmt\').value=Math.round(q*p);" />' +
          '</div>' +
          '<div class="form-group">' +
            '<label>Đơn vị</label>' +
            '<input id="mdExUnit" class="input-ctrl" type="text" value="' + esc(ex.unit || "") + '" />' +
          '</div>' +
        '</div>' +
        '<div class="modal-grid" style="margin-bottom:12px;">' +
          '<div class="form-group">' +
            '<label>Đơn giá (đ)</label>' +
            '<input id="mdExPrice" class="input-ctrl" type="number" step="500" value="' + esc(ex.unitPrice || "") + '" oninput="var q=Number(document.getElementById(\'mdExQty\').value)||0,p=Number(this.value)||0;if(q>0&&p>0)document.getElementById(\'mdExAmt\').value=Math.round(q*p);" />' +
          '</div>' +
          '<div class="form-group">' +
            '<label>Thành tiền (VNĐ) *</label>' +
            '<input id="mdExAmt" class="input-ctrl" type="number" step="1000" value="' + esc(ex.amount || 0) + '" required />' +
          '</div>' +
        '</div>' +
        '<div class="form-group">' +
          '<label>Ghi chú cách dùng</label>' +
          '<input id="mdExNote" class="input-ctrl" type="text" value="' + esc(ex.note || "") + '" />' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="btn-secondary" onclick="MuaVuApp.closeModal()">Hủy</button>' +
          '<button type="submit" class="btn-primary">Lưu cập nhật</button>' +
        '</div>' +
      '</form>';

    openModalHtml(html);
  }

  function saveEditExpenseModal(ev, expId) {
    ev.preventDefault();
    var s = getCurrentSeason();
    (s.expenses || []).forEach(function (ex) {
      if (ex.id === expId) {
        ex.category = document.getElementById("mdExCat").value;
        ex.date = document.getElementById("mdExDate").value;
        ex.title = document.getElementById("mdExTitle").value.trim();
        ex.qty = Number(document.getElementById("mdExQty").value) || 0;
        ex.unit = document.getElementById("mdExUnit").value.trim();
        ex.unitPrice = Number(document.getElementById("mdExPrice").value) || 0;
        ex.amount = Math.round(Number(document.getElementById("mdExAmt").value) || 0);
        ex.note = document.getElementById("mdExNote").value.trim();
      }
    });
    saveDb();
    closeModal();
    renderAll();
    showToast("✅ Đã cập nhật khoản chi phí!");
  }

  // ==================== SAO LƯU & NẠP DỮ LIỆU JSON (TƯƠNG THÍCH CẢ SỔ CÂN LÚA 2.0) ====================
  function exportBackupJson() {
    var dataStr = JSON.stringify(state.db, null, 2);
    var blob = new Blob([dataStr], { type: "application/json;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "SoMuaVu_SaoLuu_" + todayIso() + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    showToast("⬇️ Đã tải file sao lưu dữ liệu (.json)");
  }

  function importBackupJson(ev) {
    var file = ev.target.files && ev.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(reader.result);
        // Trường hợp 1: File sao lưu chuẩn của Sổ Mùa Vụ Đơn Giản
        if (parsed && Array.isArray(parsed.seasons) && parsed.seasons.length > 0) {
          state.db = parsed;
          saveDb();
          renderAll();
          showToast("✅ Đã khôi phục " + parsed.seasons.length + " vụ mùa thành công!");
          return;
        }
        // Trường hợp 2: Nạp từ file SoCanLua_DuLieu_DongBo.json của Sổ Cân Lúa 2.0
        if (parsed && parsed.seasonDb && Array.isArray(parsed.seasonDb.expenses)) {
          var importedExpenses = parsed.seasonDb.expenses.map(function (e, i) {
            return {
              id: e.id || ("imp_" + i),
              category: CATEGORIES[e.category] ? e.category : "other",
              date: e.date || todayIso(),
              title: e.title || "Chi phí nhập",
              qty: Number(e.quantity) || 0,
              unit: e.unit || "",
              unitPrice: Number(e.unitPrice) || 0,
              amount: Number(e.amount) || 0,
              note: e.usageNote || ""
            };
          });
          var newS = {
            id: "s_imp_" + Date.now(),
            name: "Vụ nhập từ Sổ Cân Lúa 2.0",
            variety: "Đài Thơm 8",
            area: 10,
            areaUnit: "Công (1.300m²)",
            sowingDate: todayIso(),
            growthDays: 93,
            seedRate: 12,
            harvestKg: 0,
            sellPrice: 8200,
            otherIncome: 0,
            completedTasks: {},
            landChecks: {},
            expenses: importedExpenses
          };
          state.db.seasons.unshift(newS);
          state.db.currentSeasonId = newS.id;
          saveDb();
          renderAll();
          showToast("✅ Đã nhập " + importedExpenses.length + " khoản chi từ Sổ Cân Lúa 2.0!");
          return;
        }
        showToast("⚠️ Định dạng file JSON không hợp lệ!");
      } catch (err) {
        showToast("⚠️ Không đọc được file JSON!");
      }
    };
    reader.readAsText(file, "UTF-8");
    ev.target.value = "";
  }

  // ==================== XUẤT FILE EXCEL (.XLSX CHUẨN OPENXML KHÔNG CẢNH BÁO) ====================
  function crc32(bytes) {
    var table = window._crcTable;
    if (!table) {
      table = new Uint32Array(256);
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) {
          c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        }
        table[n] = c >>> 0;
      }
      window._crcTable = table;
    }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) {
      crc = table[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function buildZipBlob(files) {
    var enc = new TextEncoder();
    var localParts = [];
    var centralParts = [];
    var offset = 0;

    files.forEach(function (f) {
      var nameBytes = enc.encode(f.name);
      var dataBytes = typeof f.content === "string" ? enc.encode(f.content) : f.content;
      var crc = crc32(dataBytes);
      var size = dataBytes.length;

      var lh = new Uint8Array(30 + nameBytes.length);
      var lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8
      lv.setUint16(8, 0, true);      // Store
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lh.set(nameBytes, 30);

      localParts.push(lh, dataBytes);

      var ch = new Uint8Array(46 + nameBytes.length);
      var cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);

      centralParts.push(ch);
      offset += lh.length + size;
    });

    var centralSize = centralParts.reduce(function (s, p) { return s + p.length; }, 0);
    var eocd = new Uint8Array(22);
    var ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);

    return new Blob(localParts.concat(centralParts, [eocd]), {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
  }

  function xmlEsc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function colName(idx) {
    var s = "";
    var n = idx + 1;
    while (n > 0) {
      var m = (n - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function buildWorksheetXml(rows, colWidths) {
    var colsXml = "<cols>" + colWidths.map(function (w, i) {
      return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>';
    }).join("") + "</cols>";

    var rowsXml = rows.map(function (r, rIdx) {
      var rowNum = rIdx + 1;
      var cells = (r || []).map(function (cell, cIdx) {
        if (!cell || cell.v === "" || cell.v == null) return "";
        var ref = colName(cIdx) + rowNum;
        var stAttr = cell.s ? (' s="' + cell.s + '"') : "";
        if (cell.t === "n") {
          return '<c r="' + ref + '"' + stAttr + '><v>' + (Number(cell.v) || 0) + '</v></c>';
        }
        return '<c r="' + ref + '" t="inlineStr"' + stAttr + '><is><t>' + xmlEsc(cell.v) + '</t></is></c>';
      }).join("");
      return '<row r="' + rowNum + '">' + cells + '</row>';
    }).join("");

    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      colsXml + '<sheetData>' + rowsXml + '</sheetData></worksheet>';
  }

  function exportExcelXlsx() {
    var s = getCurrentSeason();
    var st = computeSeasonStats(s);

    var cStr = function (v, style) { return { t: "s", v: v, s: style || 0 }; };
    var cNum = function (v, style) { return { t: "n", v: Number(v) || 0, s: style || 3 }; };

    // Sheet 1: Báo cáo Tổng hợp & Chi tiết chi phí
    var rows1 = [
      [cStr("BÁO CÁO QUẢN LÝ MÙA VỤ - " + (s.name || "").toUpperCase(), 1)],
      [cStr("Giống: " + (s.variety || "") + " | Diện tích: " + s.area + " " + (s.areaUnit || "Công") + " | Ngày sạ: " + fmtDateVi(s.sowingDate) + " | Dự kiến gặt: " + fmtDateVi(st.expectedHarvestDate), 2)],
      [],
      [cStr("CHỈ TIÊU TỔNG HỢP", 2), cStr("GIÁ TRỊ", 2), cStr("GHI CHÚ", 2)],
      [cStr("1. Tổng chi phí đầu tư (VNĐ)", 0), cNum(st.totalCost, 3), cStr("Bình quân " + fmtNum(st.costPerArea) + " đ / công", 0)],
      [cStr("2. Sản lượng thu hoạch (Kg)", 0), cNum(st.harvestKg, 3), cStr("Năng suất: " + st.yieldPerArea + " kg / công", 0)],
      [cStr("3. Giá bán lúa (đ/Kg)", 0), cNum(st.sellPrice, 3), cStr("", 0)],
      [cStr("4. Tổng doanh thu bán lúa (VNĐ)", 0), cNum(st.totalRevenue, 3), cStr("", 0)],
      [cStr("5. Lợi nhuận ròng (Thu - Chi)", 4), cNum(st.profit, 4), cStr("Bình quân " + fmtNum(st.profitPerArea) + " đ / công", 0)],
      [],
      [cStr("STT", 2), cStr("Ngày chi", 2), cStr("Nhóm chi phí", 2), cStr("Tên khoản chi", 2), cStr("Số lượng", 2), cStr("Đơn vị", 2), cStr("Đơn giá (đ)", 2), cStr("Thành tiền (VNĐ)", 2), cStr("Ghi chú cách sử dụng", 2)]
    ];

    (s.expenses || []).forEach(function (ex, idx) {
      var cat = CATEGORIES[ex.category] || CATEGORIES.other;
      rows1.push([
        cNum(idx + 1, 0),
        cStr(fmtDateVi(ex.date), 0),
        cStr(cat.name, 0),
        cStr(ex.title, 0),
        cNum(ex.qty || 0, 3),
        cStr(ex.unit || "", 0),
        cNum(ex.unitPrice || 0, 3),
        cNum(ex.amount || 0, 3),
        cStr(ex.note || "", 0)
      ]);
    });

    rows1.push([
      cStr("", 4), cStr("", 4), cStr("", 4), cStr("TỔNG CHI PHÍ CẢ VỤ", 4),
      cStr("", 4), cStr("", 4), cStr("", 4), cNum(st.totalCost, 4), cStr("", 4)
    ]);

    // Sheet 2: Lịch mùa vụ & Định mức phân bón
    var rows2 = [
      [cStr("LỊCH CANH TÁC & BẢNG PHÂN BÓN - " + (s.name || "").toUpperCase(), 1)],
      [],
      [cStr("Ngày dự kiến", 2), cStr("Thời điểm", 2), cStr("Công việc cần làm", 2), cStr("Trạng thái", 2), cStr("Hướng dẫn kỹ thuật", 2)]
    ];
    SCHEDULE_TEMPLATE.forEach(function (m) {
      var off = m.offset === null ? st.growthDays : m.offset;
      var done = (s.completedTasks && s.completedTasks[m.id]) ? "Đã xong" : "Chưa làm";
      rows2.push([
        cStr(fmtDateVi(addDaysIso(s.sowingDate, off)), 0),
        cStr(off < 0 ? ("Trước sạ " + Math.abs(off) + " ngày") : (off + " NSS"), 0),
        cStr(m.title, 0),
        cStr(done, 0),
        cStr(m.desc, 0)
      ]);
    });

    var stylesXml =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0"/></numFmts>' +
      '<fonts count="3">' +
        '<font><sz val="11"/><name val="Arial"/></font>' +
        '<font><b/><sz val="13"/><color rgb="FFFFFFFF"/><name val="Arial"/></font>' +
        '<font><b/><sz val="11"/><color rgb="FF14532D"/><name val="Arial"/></font>' +
      '</fonts>' +
      '<fills count="4">' +
        '<fill><patternFill patternType="none"/></fill>' +
        '<fill><patternFill patternType="gray125"/></fill>' +
        '<fill><patternFill patternType="solid"><fgColor rgb="FF15803D"/></patternFill></fill>' +
        '<fill><patternFill patternType="solid"><fgColor rgb="FFDCFCE7"/></patternFill></fill>' +
      '</fills>' +
      '<borders count="2">' +
        '<border><left/><right/><top/><bottom/><diagonal/></border>' +
        '<border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/><diagonal/></border>' +
      '</borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="5">' +
        '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1"/>' +
        '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/>' +
        '<xf numFmtId="0" fontId="2" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1"/>' +
        '<xf numFmtId="164" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1"/>' +
        '<xf numFmtId="164" fontId="2" fillId="3" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>' +
      '</cellXfs>' +
      '</styleSheet>';

    var files = [
      {
        name: "[Content_Types].xml",
        content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
          '<Default Extension="xml" ContentType="application/xml"/>' +
          '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
          '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
          '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
          '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
          '</Types>'
      },
      {
        name: "_rels/.rels",
        content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
          '</Relationships>'
      },
      {
        name: "xl/workbook.xml",
        content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
          '<sheets>' +
            '<sheet name="Thu Chi Mua Vu" sheetId="1" r:id="rId1"/>' +
            '<sheet name="Lich Canh Tac" sheetId="2" r:id="rId2"/>' +
          '</sheets></workbook>'
      },
      {
        name: "xl/_rels/workbook.xml.rels",
        content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
          '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>' +
          '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
          '</Relationships>'
      },
      { name: "xl/styles.xml", content: stylesXml },
      { name: "xl/worksheets/sheet1.xml", content: buildWorksheetXml(rows1, [8, 14, 18, 40, 12, 12, 15, 18, 44]) },
      { name: "xl/worksheets/sheet2.xml", content: buildWorksheetXml(rows2, [14, 20, 42, 14, 54]) }
    ];

    var blob = buildZipBlob(files);
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    var safeName = (s.name || "MuaVu").replace(/[^a-zA-Z0-9_-]/g, "_");
    a.download = "SoMuaVu_" + safeName + "_" + todayIso() + ".xlsx";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    showToast("📊 Đã xuất báo cáo Excel (.xlsx) thành công!");
  }

  // Khởi chạy ứng dụng
  window.MuaVuApp = {
    setTab: setTab,
    switchSeason: switchSeason,
    selectCategory: selectCategory,
    setFilterCategory: setFilterCategory,
    onSearchExpense: onSearchExpense,
    toggleQtyCalc: toggleQtyCalc,
    applyPreset: applyPreset,
    recalcQuickAmount: recalcQuickAmount,
    submitQuickExpense: submitQuickExpense,
    deleteExpense: deleteExpense,
    toggleScheduleTask: toggleScheduleTask,
    prefillExpenseFromSchedule: prefillExpenseFromSchedule,
    quickGoExpense: quickGoExpense,
    updateSeedRate: updateSeedRate,
    toggleLandCheck: toggleLandCheck,
    deleteCurrentSeason: deleteCurrentSeason,
    openSeasonModal: openSeasonModal,
    onVarietyInputChanged: onVarietyInputChanged,
    saveSeasonModal: saveSeasonModal,
    openHarvestModal: openHarvestModal,
    previewHarvestCalc: previewHarvestCalc,
    saveHarvestModal: saveHarvestModal,
    openEditExpenseModal: openEditExpenseModal,
    saveEditExpenseModal: saveEditExpenseModal,
    closeModal: closeModal,
    exportBackupJson: exportBackupJson,
    importBackupJson: importBackupJson,
    exportExcelXlsx: exportExcelXlsx
  };

  document.addEventListener("DOMContentLoaded", function () {
    loadDb();
    renderAll();
  });
})();
