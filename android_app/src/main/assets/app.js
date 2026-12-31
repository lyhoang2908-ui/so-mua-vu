// Ứng dụng Sổ Cân Lúa 2.0 - Tối ưu hóa cho Samsung Galaxy S24 FE
(function () {
    var STORAGE_KEY = "SOCANLUA_S24FE_DB_V2";
    var db = null;
    var currentScreen = "home"; // "home" | "detail"
    var currentTicketId = null;
    var searchQuery = "";
    var bagSearchQuery = "";
    var summaryCollapsed = false;

    // Trạng thái bàn phím nhập mã cân
    var keypadOpen = false;
    var editingBagIndex = 0; // 0-based index trong ticket.bags
    var keypadBuffer = "";
    var autoDecimalMode = true; // Nhập 3 chữ số tự hiểu 1 số lẻ (VD: 646 -> 64.6)

    function loadDatabase() {
        var raw = "";
        try {
            if (window.AndroidBridge && typeof window.AndroidBridge.loadData === "function") {
                raw = window.AndroidBridge.loadData();
            }
        } catch (e) {}

        if (!raw) {
            try {
                raw = localStorage.getItem(STORAGE_KEY) || "";
            } catch (e) {}
        }

        if (raw) {
            try {
                var parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.groups) && Array.isArray(parsed.tickets)) {
                    db = parsed;
                    return;
                }
            } catch (e) {}
        }

        db = JSON.parse(JSON.stringify(window.DEFAULT_SOCANLUA_DB));
        saveDatabase();
    }

    function saveDatabase() {
        var json = JSON.stringify(db);
        try {
            localStorage.setItem(STORAGE_KEY, json);
        } catch (e) {}
        try {
            if (window.AndroidBridge && typeof window.AndroidBridge.saveData === "function") {
                window.AndroidBridge.saveData(json);
            }
        } catch (e) {}
    }

    function haptic(ms) {
        try {
            if (window.AndroidBridge && typeof window.AndroidBridge.vibrate === "function") {
                window.AndroidBridge.vibrate(ms || 18);
            }
        } catch (e) {}
    }

    function showToast(msg) {
        var el = document.getElementById("toastBanner");
        if (!el) return;
        el.textContent = msg;
        el.style.display = "block";
        clearTimeout(window._toastTimer);
        window._toastTimer = setTimeout(function () {
            el.style.display = "none";
        }, 2800);
    }

    // Định dạng số chuẩn theo hình ảnh
    function fmtInt(n) {
        var val = Math.round(Number(n) || 0);
        return val.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }

    function fmtKgWithComma(n, decimals) {
        var d = typeof decimals === "number" ? decimals : 1;
        var val = Number(n) || 0;
        var parts = val.toFixed(d).split(".");
        parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        return parts.join(".");
    }

    function fmtCellComma(n, decimals) {
        var d = typeof decimals === "number" ? decimals : 1;
        var val = Number(n) || 0;
        return val.toFixed(d).replace(".", ",");
    }

    function fmtTwoDigits(n) {
        var val = Math.floor(Number(n) || 0);
        if (val === 0) return "00";
        return val < 10 ? "0" + val : String(val);
    }

    function formatDisplayDateTime(dateStr, timeStr) {
        if (!dateStr) return "";
        var p = dateStr.split("-");
        if (p.length === 3) {
            return p[2] + "-" + p[1] + "-" + p[0] + (timeStr ? " " + timeStr : "");
        }
        return dateStr + (timeStr ? " " + timeStr : "");
    }

    // Tính toán đầy đủ 13 thông số của 1 phiếu cân
    function calcTicketStats(ticket) {
        var bags = Array.isArray(ticket.bags) ? ticket.bags : [];
        var bagCount = bags.length;
        var totalTenths = 0;
        for (var i = 0; i < bagCount; i++) {
            totalTenths += Math.round((Number(bags[i]) || 0) * 10);
        }
        var totalKg = Number((totalTenths / 10).toFixed(1));

        var tareKg = Number(ticket.tareKg) || 0;
        if (ticket.tareMode === "rate" && Number(ticket.tareRate) > 0) {
            tareKg = Number((bagCount / Number(ticket.tareRate)).toFixed(1));
            ticket.tareKg = tareKg;
        }

        var deductionKg = Number(ticket.deductionKg) || 0;
        var netKg = Number((totalKg - tareKg - deductionKg).toFixed(1));
        if (netKg < 0) netKg = 0;

        var pricePerKg = Number(ticket.pricePerKg) || 0;
        var totalAmount = Math.round(netKg * pricePerKg);
        var deposit = Math.round(Number(ticket.deposit) || 0);
        var paid = Math.round(Number(ticket.paid) || 0);
        var remainingPay = totalAmount - deposit - paid;

        var area = Number(ticket.area) || 0;
        var avgYield = area > 0 ? Number((totalKg / area).toFixed(1)) : 0;

        return {
            bagCount: bagCount,
            totalKg: totalKg,
            tareKg: tareKg,
            deductionKg: deductionKg,
            netKg: netKg,
            pricePerKg: pricePerKg,
            totalAmount: totalAmount,
            deposit: deposit,
            paid: paid,
            remainingPay: remainingPay,
            area: area,
            avgYield: avgYield
        };
    }

    // Tính toán thống kê của 1 Nhóm
    function calcGroupStats(groupId) {
        var groupTickets = db.tickets.filter(function (t) {
            return t.groupId === groupId;
        });
        var count = groupTickets.length;
        var totalBags = 0;
        var totalTare = 0;
        var totalDeduction = 0;
        var totalKg = 0;
        var totalPaid = 0;
        var totalRemaining = 0;
        var totalMoney = 0;

        groupTickets.forEach(function (t) {
            var st = calcTicketStats(t);
            totalBags += st.bagCount;
            totalTare += st.tareKg;
            totalDeduction += st.deductionKg;
            totalKg += st.totalKg;
            totalPaid += (st.deposit + st.paid);
            totalRemaining += st.remainingPay;
            totalMoney += st.totalAmount;
        });

        return {
            ticketCount: count,
            totalBags: totalBags,
            totalTare: Number(totalTare.toFixed(1)),
            totalDeduction: Number(totalDeduction.toFixed(1)),
            totalKg: Number(totalKg.toFixed(1)),
            totalPaid: totalPaid,
            totalRemaining: totalRemaining,
            totalMoney: totalMoney,
            tickets: groupTickets
        };
    }

    function getTicketById(id) {
        for (var i = 0; i < db.tickets.length; i++) {
            if (db.tickets[i].id === id) return db.tickets[i];
        }
        return null;
    }

    function getGroupById(id) {
        for (var i = 0; i < db.groups.length; i++) {
            if (db.groups[i].id === id) return db.groups[i];
        }
        return null;
    }

    // ==================== RENDER MÀN HÌNH CHÍNH (SCREENSHOT 1 & 5) ====================
    function renderHomeScreen() {
        currentScreen = "home";
        var appRoot = document.getElementById("appRoot");
        var q = (searchQuery || "").trim().toLowerCase();

        var html = "";
        // Header Sổ Cân Lúa
        html += '<header class="app-header">';
        html += '  <div class="header-left">';
        html += '    <button class="header-btn" onclick="App.onHeaderBackHome()" title="Trang chủ">';
        html += '      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>';
        html += '    </button>';
        html += '    <div class="header-title">Sổ Cân Lúa</div>';
        html += '  </div>';
        html += '  <div class="header-right">';
        html += '    <button class="header-btn" onclick="App.openPcSyncModal()" title="Đồng bộ 2 chiều với Windows 10/11">';
        html += '      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>';
        html += '    </button>';
        html += '    <button class="header-btn" onclick="App.openSecuritySettingsModal()" title="Bảo mật & Khóa ứng dụng">';
        html += '      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';
        html += '    </button>';
        html += '    <button class="header-btn" onclick="App.openExportAllExcelModal()" title="Xuất ra file Excel (.xlsx)">';
        html += '      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 13l6 6M15 13l-6 6"/></svg>';
        html += '    </button>';
        html += '    <button class="header-btn" onclick="App.openSettingsModal()" title="Cài đặt & Sao lưu">';
        html += '      <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
        html += '    </button>';
        html += '    <button class="header-btn" onclick="App.openOverallReport()" title="Tổng hợp mùa vụ">';
        html += '      <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16l3-2 3 2 3-2 3 2 3-2V4a2 2 0 0 0-2-2z"/><line x1="8" y1="9" x2="16" y2="9"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="12" y2="17"/></svg>';
        html += '    </button>';
        html += '  </div>';
        html += '</header>';

        // Thanh công cụ phụ (QR, User+, Tìm kiếm, A-Z, Grid View Toggle)
        html += '<div class="sub-toolbar">';
        html += '  <button class="tool-icon-btn" onclick="App.showQrOverview()" title="Mã QR">';
        html += '    <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="#094679" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="3" height="3"/><path d="M21 14h-3v3M18 21h3v-3M14 20h2"/></svg>';
        html += '  </button>';
        html += '  <button class="tool-icon-btn" onclick="App.openNewGroupModal()" title="Thêm nhóm mới">';
        html += '    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#094679" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>';
        html += '  </button>';
        html += '  <div class="search-box">';
        html += '    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#000000" stroke-width="2.3"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>';
        html += '    <input id="homeSearchInput" type="text" placeholder="Tìm kiếm..." value="' + escapeHtml(searchQuery) + '" oninput="App.onSearchInput(this.value)" />';
        html += '  </div>';
        html += '  <button class="tool-icon-btn" onclick="App.toggleSortOrder()" title="Sắp xếp A-Z">';
        html += '    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#094679" stroke-width="1.9"><text x="2" y="16" font-size="11" font-weight="bold" fill="#094679" stroke="none">A</text><text x="11" y="16" font-size="11" font-weight="bold" fill="#094679" stroke="none">Z</text><path d="M12 4l3 3H9l3-3zM12 20l-3-3h6l-3 3z"/></svg>';
        html += '  </button>';
        html += '  <button class="tool-icon-btn" onclick="App.toggleHomeViewMode()" title="Đổi chế độ xem">';
        html += '    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#094679" stroke-width="2.1"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>';
        html += '  </button>';
        html += '</div>';

        // Thanh truy cập nhanh Quản Lý Mùa Vụ (Chi phí, Làm đất, Giống, Phân bón, Thuốc BVTV)
        html += '<div class="season-quick-bar">';
        html += '  <div class="season-quick-header" onclick="App.openSeasonManager(null, \'overview\')">';
        html += '    <div class="season-quick-title"><span>🌾</span><span>QUẢN LÝ MÙA VỤ & CANH TÁC</span></div>';
        html += '    <span class="season-quick-cta">Mở sổ mùa vụ ➔</span>';
        html += '  </div>';
        html += '  <div class="season-quick-pills">';
        html += '    <button class="season-pill-btn" onclick="App.openSeasonManager(null, \'expenses\')">💰 Chi phí & Lãi</button>';
        html += '    <button class="season-pill-btn" onclick="App.openSeasonManager(null, \'land\')">🚜 Làm đất</button>';
        html += '    <button class="season-pill-btn" onclick="App.openSeasonManager(null, \'seeds\')">🌱 Giống lúa</button>';
        html += '    <button class="season-pill-btn" onclick="App.openSeasonManager(null, \'fertilizer\')">🧪 Phân bón</button>';
        html += '    <button class="season-pill-btn" onclick="App.openSeasonManager(null, \'pesticide\')">💊 Thuốc BVTV</button>';
        html += '    <button class="season-pill-btn" style="background:#FFF8E1;color:#094679;" onclick="App.openPcSyncModal()">💻 Đồng bộ Windows</button>';
        html += '  </div>';
        html += '</div>';

        html += '<main class="main-container">';

        var groups = db.groups.slice();
        if (db.sortOrder === "az") {
            groups.sort(function (a, b) { return a.name.localeCompare(b.name); });
        }

        groups.forEach(function (grp) {
            var st = calcGroupStats(grp.id);
            var filteredTickets = st.tickets.filter(function (t) {
                if (!q) return true;
                return t.name.toLowerCase().indexOf(q) !== -1 ||
                       grp.name.toLowerCase().indexOf(q) !== -1 ||
                       (t.date && t.date.indexOf(q) !== -1);
            });
            if (q && filteredTickets.length === 0 && grp.name.toLowerCase().indexOf(q) === -1) {
                return;
            }

            if (db.viewMode === "cards") {
                // CHẾ ĐỘ XEM 1: THẺ TỔNG HỢP NHÓM (SCREENSHOT 1)
                html += '<section class="group-card">';
                html += '  <div class="group-card-header">';
                html += '    <div class="group-title-wrap" onclick="App.openGroupTicketsModal(\'' + grp.id + '\')">';
                html += '      <svg width="24" height="24" viewBox="0 0 24 24" fill="#094679"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>';
                html += '      <span class="group-title-text">' + escapeHtml(grp.name) + '</span>';
                html += '    </div>';
                html += '    <div class="group-header-actions">';
                html += '      <button class="season-badge-btn" onclick="App.openSeasonManager(\'' + grp.id + '\', \'overview\')" title="Quản lý chi phí & mùa vụ nhóm này">🌾 Mùa vụ</button>';
                html += '      <button class="excel-badge-btn" onclick="App.openExportGroupExcelModal(\'' + grp.id + '\')" title="Xuất file Excel nhóm này">XLS</button>';
                html += '      <button class="orange-icon-btn" onclick="App.printGroupSummary(\'' + grp.id + '\')" title="In nhóm">';
                html += '        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#F57C00" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>';
                html += '      </button>';
                html += '      <button class="orange-icon-btn" onclick="App.toggleGroupCollapse(\'' + grp.id + '\')" title="Thu gọn / Mở rộng">';
                html += '        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#F57C00" stroke-width="2.4"><polyline points="7 7 12 12 17 7"/><polyline points="7 13 12 18 17 13"/></svg>';
                html += '      </button>';
                html += '    </div>';
                html += '  </div>';

                if (!grp.collapsed) {
                    html += '  <div class="group-stats-list" onclick="App.openGroupTicketsModal(\'' + grp.id + '\')">';
                    // 1. Số lượng
                    html += '    <div class="stat-row">';
                    html += '      <div class="stat-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#37474F" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>';
                    html += '      <div class="stat-label">Số lượng</div>';
                    html += '      <div class="stat-value val-navy">' + fmtTwoDigits(st.ticketCount) + '</div>';
                    html += '    </div>';
                    // 2. Số bao
                    html += '    <div class="stat-row">';
                    html += '      <div class="stat-icon"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#37474F" stroke-width="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg></div>';
                    html += '      <div class="stat-label">Số bao</div>';
                    html += '      <div class="stat-value val-purple">' + fmtInt(st.totalBags) + ' bao - ' + st.totalTare.toFixed(1) + ' + ' + st.totalDeduction.toFixed(1) + ' kg</div>';
                    html += '    </div>';
                    // 3. Tổng khối lượng
                    html += '    <div class="stat-row">';
                    html += '      <div class="stat-icon"><span style="font-size:20px;font-weight:800;color:#263238;">&Sigma;</span></div>';
                    html += '      <div class="stat-label">Tổng khối lượng</div>';
                    html += '      <div class="stat-value val-purple">' + fmtKgWithComma(st.totalKg, 1) + ' kg</div>';
                    html += '    </div>';
                    // 4. Đã trả
                    html += '    <div class="stat-row">';
                    html += '      <div class="stat-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#263238" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M14.5 9a2.5 2.5 0 0 0-5 0c0 2.5 5 2 5 5a2.5 2.5 0 0 1-5 0M12 5.5v13"/></svg></div>';
                    html += '      <div class="stat-label">Đã trả</div>';
                    html += '      <div class="stat-value val-orange-red">' + fmtInt(st.totalPaid) + ' đ</div>';
                    html += '    </div>';
                    // 5. Nợ lại
                    html += '    <div class="stat-row">';
                    html += '      <div class="stat-icon"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#263238" stroke-width="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg></div>';
                    html += '      <div class="stat-label">Nợ lại</div>';
                    html += '      <div class="stat-value val-orange-red">' + fmtInt(st.totalRemaining) + ' đ</div>';
                    html += '    </div>';
                    // 6. Tổng tiền
                    html += '    <div class="stat-row">';
                    html += '      <div class="stat-icon"><span style="font-size:21px;font-weight:700;color:#263238;">$</span></div>';
                    html += '      <div class="stat-label">Tổng tiền</div>';
                    html += '      <div class="stat-value val-orange-red">' + fmtInt(st.totalMoney) + ' đ</div>';
                    html += '    </div>';
                    html += '  </div>';

                    // 4 nút hành động: MỚI, SỬA, GỌI, XÓA
                    html += '  <div class="group-action-bar">';
                    html += '    <button class="grp-btn grp-btn-new" onclick="App.openNewTicketModal(\'' + grp.id + '\')">';
                    html += '      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>';
                    html += '      <span>MỚI</span>';
                    html += '    </button>';
                    html += '    <button class="grp-btn grp-btn-edit" onclick="App.openEditGroupModal(\'' + grp.id + '\')">';
                    html += '      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>';
                    html += '      <span>SỬA</span>';
                    html += '    </button>';
                    html += '    <button class="grp-btn grp-btn-call" onclick="App.callGroupPhone(\'' + grp.id + '\')">';
                    html += '      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>';
                    html += '      <span>GỌI</span>';
                    html += '    </button>';
                    html += '    <button class="grp-btn grp-btn-del" onclick="App.deleteGroup(\'' + grp.id + '\')">';
                    html += '      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';
                    html += '      <span>XÓA</span>';
                    html += '    </button>';
                    html += '  </div>';
                }

                html += '</section>';
            } else {
                // CHẾ ĐỘ XEM 2: DANH SÁCH CHI TIẾT THEO NGÀY (SCREENSHOT 5)
                html += '<section class="group-card">';
                html += '  <div class="group-card-header">';
                html += '    <div class="group-title-wrap" onclick="App.toggleGroupCollapse(\'' + grp.id + '\')">';
                html += '      <span class="custom-checkbox"></span>';
                html += '      <span class="group-title-text">' + escapeHtml(grp.name) + '</span>';
                html += '    </div>';
                html += '    <div class="group-header-actions">';
                html += '      <button class="season-badge-btn" onclick="App.openSeasonManager(\'' + grp.id + '\', \'overview\')" title="Quản lý chi phí & mùa vụ nhóm này">🌾 Mùa vụ</button>';
                html += '      <button class="excel-badge-btn" onclick="App.openExportGroupExcelModal(\'' + grp.id + '\')" title="Xuất file Excel nhóm này">XLS</button>';
                html += '      <button class="orange-icon-btn" onclick="App.openNewTicketModal(\'' + grp.id + '\')" title="Thêm phiếu cân">';
                html += '        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#F57C00" stroke-width="2"><path d="M11 5L5 9l6 4V5z"/><path d="M17 19V5M14 8l3-3 3 3"/></svg>';
                html += '      </button>';
                html += '      <button class="orange-icon-btn" onclick="App.toggleGroupCollapse(\'' + grp.id + '\')">';
                html += '        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#F57C00" stroke-width="2.4"><polyline points="17 11 12 6 7 11"/><polyline points="17 17 12 12 7 17"/></svg>';
                html += '      </button>';
                html += '    </div>';
                html += '  </div>';

                if (!grp.collapsed) {
                    // Gom các phiếu cân theo ngày
                    var byDate = {};
                    var dateOrder = [];
                    filteredTickets.forEach(function (t) {
                        var d = t.date || "Chưa rõ ngày";
                        if (!byDate[d]) {
                            byDate[d] = [];
                            dateOrder.push(d);
                        }
                        byDate[d].push(t);
                    });

                    if (dateOrder.length === 0) {
                        html += '<div style="padding:10px 0;color:#78909C;font-size:14px;">Chưa có phiếu cân nào. Nhấn nút + để thêm.</div>';
                    }

                    dateOrder.forEach(function (d) {
                        var dayTickets = byDate[d];
                        var daySum = 0;
                        dayTickets.forEach(function (t) {
                            daySum += calcTicketStats(t).totalAmount;
                        });
                        html += '<div class="date-group-block">';
                        html += '  <div class="date-header-row">';
                        html += '    <span>' + escapeHtml(d) + '</span>';
                        html += '    <span>' + fmtInt(daySum) + ' Đ</span>';
                        html += '  </div>';
                        dayTickets.forEach(function (t) {
                            var tst = calcTicketStats(t);
                            html += '  <div class="ticket-list-item" onclick="App.openTicketDetail(\'' + t.id + '\')">';
                            html += '    <div class="ticket-item-left">';
                            html += '      <span class="custom-checkbox light"></span>';
                            html += '      <span>' + escapeHtml(t.name) + '</span>';
                            html += '    </div>';
                            html += '    <div class="ticket-item-right">';
                            html += '      <span>' + fmtInt(tst.totalAmount) + ' đ</span>';
                            html += '      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#263238" stroke-width="2.4"><polyline points="9 18 15 12 9 6"/></svg>';
                            html += '    </div>';
                            html += '  </div>';
                        });
                        html += '</div>';
                    });
                }
                html += '</section>';
            }
        });

        html += '</main>';

        // Menu nổi 6 chức năng khi bấm nút FAB (+) góc dưới phải (giống hệt Video)
        if (window._fabMenuOpen) {
            html += '<div class="fab-menu-backdrop" onclick="App.toggleFabMenu(false)"></div>';
            html += '<div class="fab-popup-menu">';
            html += '  <button class="fab-menu-item fab-item-quick" onclick="App.onFabQuickCreate()">';
            html += '    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>';
            html += '    <span>Thêm nhanh</span>';
            html += '  </button>';
            html += '  <button class="fab-menu-item fab-item-detail" onclick="App.openCreateScreen()">';
            html += '    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>';
            html += '    <span>Thêm mới chi tiết</span>';
            html += '  </button>';
            html += '  <button class="fab-menu-item fab-item-qr" onclick="App.onFabScanLink()">';
            html += '    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="4" height="4"/></svg>';
            html += '    <span>Quét liên kết</span>';
            html += '  </button>';
            html += '  <button class="fab-menu-item fab-item-season" onclick="App.openSeasonManager(null, \'overview\')">';
            html += '    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>';
            html += '    <span>Quản lý mùa vụ & Chi phí</span>';
            html += '  </button>';
            html += '  <button class="fab-menu-item fab-item-excel" onclick="App.openExportAllExcelModal()">';
            html += '    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 13l6 6M15 13l-6 6"/></svg>';
            html += '    <span>Xuất ra file Excel</span>';
            html += '  </button>';
            html += '  <button class="fab-menu-item fab-item-file" onclick="App.onFabImportFile()">';
            html += '    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>';
            html += '    <span>Thêm từ File</span>';
            html += '  </button>';
            html += '  <button class="fab-menu-item fab-item-cloud" onclick="App.onFabCloudData()">';
            html += '    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/><polyline points="16 16 12 12 8 16"/><line x1="12" y1="12" x2="12" y2="21"/></svg>';
            html += '    <span>Dữ liệu đám mây</span>';
            html += '  </button>';
            html += '  <button class="fab-menu-item fab-item-trash" onclick="App.onFabTrash()">';
            html += '    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';
            html += '    <span>Thùng rác</span>';
            html += '  </button>';
            html += '</div>';
        }

        // Nút FAB (+ / X) góc dưới phải
        html += '<button class="fab-add" onclick="App.toggleFabMenu()" title="Thêm mới">';
        if (window._fabMenuOpen) {
            html += '  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
        } else {
            html += '  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';
        }
        html += '</button>';

        appRoot.innerHTML = html;
    }

    // ==================== RENDER MÀN HÌNH CHI TIẾT PHIẾU CÂN (SCREENSHOTS 2, 3, 4) ====================
    function renderDetailScreen() {
        var ticket = getTicketById(currentTicketId);
        if (!ticket) {
            renderHomeScreen();
            return;
        }
        currentScreen = "detail";
        var grp = getGroupById(ticket.groupId);
        var st = calcTicketStats(ticket);
        var rowsPerCol = Number(ticket.rowsPerCol) || 5;
        var colsPerTable = Number(ticket.colsPerTable) || 5;
        var decimals = typeof ticket.decimals === "number" ? ticket.decimals : 1;
        var bagsPerTable = rowsPerCol * colsPerTable; // Mặc định 5x5 = 25 bao/bảng

        var appRoot = document.getElementById("appRoot");
        var html = "";

        // Header chi tiết (VD: <- 2026V2BE      [QR] Quét mã)
        html += '<header class="app-header">';
        html += '  <div class="header-left">';
        html += '    <button class="header-btn" onclick="App.backToHome()">';
        html += '      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>';
        html += '    </button>';
        html += '    <div class="header-title bold-code" onclick="App.openEditTicketMetaModal()">' + escapeHtml(ticket.name.toUpperCase()) + '</div>';
        html += '  </div>';
        html += '  <div class="header-right">';
        html += '    <button class="excel-header-pill-btn" onclick="App.openExportTicketExcelModal()" title="Xuất phiếu cân ra Excel (.xlsx)">';
        html += '      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 13l6 6M15 13l-6 6"/></svg>';
        html += '      <span>Xuất Excel</span>';
        html += '    </button>';
        html += '    <button class="qr-scan-header-btn" onclick="App.showTicketQrModal()">';
        html += '      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="3" height="3"/><path d="M21 14h-3v3M18 21h3v-3"/></svg>';
        html += '      <span>Quét mã</span>';
        html += '    </button>';
        html += '  </div>';
        html += '</header>';

        html += '<main class="detail-container">';

        // Khối Bảng tổng hợp 13 dòng (Có thể Ẩn/Hiện bằng nút Ẩn/Hiện)
        if (!summaryCollapsed) {
            html += '<section class="summary-card">';
            // 3 Pills đầu bảng: Lúa | 2026 | 27-08-2026 09:08
            html += '  <div class="ticket-meta-pills" onclick="App.openEditTicketMetaModal()">';
            html += '    <span class="meta-pill">🌾 ' + escapeHtml(ticket.productType || "Lúa") + '</span>';
            html += '    <span class="meta-pill">' + escapeHtml(grp ? grp.name : "Mặc định") + '</span>';
            html += '    <span class="meta-pill">' + escapeHtml(formatDisplayDateTime(ticket.date, ticket.time)) + '</span>';
            html += '  </div>';

            html += '  <table class="summary-table">';
            // 1. Tổng KL
            html += '    <tr onclick="App.openKeypadAtEnd()">';
            html += '      <td class="col-label">Tổng KL</td>';
            html += '      <td class="col-val c-navy">' + fmtKgWithComma(st.totalKg, decimals) + '</td>';
            html += '      <td class="col-unit">KG</td>';
            html += '    </tr>';
            // 2. Tổng số bao
            html += '    <tr onclick="App.openKeypadAtEnd()">';
            html += '      <td class="col-label">Tổng số bao</td>';
            html += '      <td class="col-val c-navy">' + fmtInt(st.bagCount) + '</td>';
            html += '      <td class="col-unit">SL</td>';
            html += '    </tr>';
            // 3. Trừ bì (?)
            html += '    <tr onclick="App.openEditFieldModal(\'tare\')">';
            html += '      <td class="col-label"><div class="label-flex"><span>Trừ bì</span><span class="help-circle">?</span></div></td>';
            html += '      <td class="col-val c-indigo">' + fmtKgWithComma(st.tareKg, 1) + '</td>';
            html += '      <td class="col-unit">KG</td>';
            html += '    </tr>';
            // 4. Khấu hao (?)
            html += '    <tr onclick="App.openEditFieldModal(\'deduction\')">';
            html += '      <td class="col-label"><div class="label-flex"><span>Khấu hao</span><span class="help-circle">?</span></div></td>';
            html += '      <td class="col-val c-indigo">' + fmtKgWithComma(st.deductionKg, 1) + '</td>';
            html += '      <td class="col-unit">KG</td>';
            html += '    </tr>';
            // 5. KL còn lại
            html += '    <tr>';
            html += '      <td class="col-label">KL còn lại</td>';
            html += '      <td class="col-val c-red-orange">' + fmtKgWithComma(st.netKg, decimals) + '</td>';
            html += '      <td class="col-unit">KG</td>';
            html += '    </tr>';
            // 6. Đơn giá (?)
            html += '    <tr onclick="App.openEditFieldModal(\'price\')">';
            html += '      <td class="col-label"><div class="label-flex"><span>Đơn giá</span><span class="help-circle">?</span></div></td>';
            html += '      <td class="col-val c-red-orange">' + fmtInt(st.pricePerKg) + '</td>';
            html += '      <td class="col-unit">Đ/KG</td>';
            html += '    </tr>';
            // 7. Thành tiền (có icon đọc giọng nói)
            html += '    <tr onclick="App.speakMoneyAmount(' + st.totalAmount + ')">';
            html += '      <td class="col-label"><div class="label-flex"><span>Thành tiền</span><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2"><circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/><path d="M18 8a3 3 0 0 1 0 5M20.5 6a6 6 0 0 1 0 9"/></svg></div></td>';
            html += '      <td class="col-val c-red-orange">' + fmtInt(st.totalAmount) + '</td>';
            html += '      <td class="col-unit">Đ</td>';
            html += '    </tr>';
            // 8. Tiền đặt cọc
            html += '    <tr onclick="App.openEditFieldModal(\'deposit\')">';
            html += '      <td class="col-label">Tiền đặt cọc</td>';
            html += '      <td class="col-val c-purple">' + fmtInt(st.deposit) + '</td>';
            html += '      <td class="col-unit">Đ</td>';
            html += '    </tr>';
            // 9. Đã trả
            html += '    <tr onclick="App.openEditFieldModal(\'paid\')">';
            html += '      <td class="col-label">Đã trả</td>';
            html += '      <td class="col-val c-purple">' + fmtInt(st.paid) + '</td>';
            html += '      <td class="col-unit">Đ</td>';
            html += '    </tr>';
            // 10. Thanh toán (?)
            html += '    <tr onclick="App.speakMoneyAmount(' + st.remainingPay + ')">';
            html += '      <td class="col-label"><div class="label-flex"><span>Thanh toán</span><span class="help-circle">?</span></div></td>';
            html += '      <td class="col-val c-purple">' + fmtInt(st.remainingPay) + '</td>';
            html += '      <td class="col-unit">Đ</td>';
            html += '    </tr>';
            // 11. Diện tích (?)
            html += '    <tr onclick="App.openEditFieldModal(\'area\')">';
            html += '      <td class="col-label"><div class="label-flex"><span>Diện tích</span><span class="help-circle">?</span></div></td>';
            html += '      <td class="col-val c-green">' + (st.area > 0 ? st.area : "0") + '</td>';
            html += '      <td class="col-unit">' + escapeHtml(ticket.areaUnit || "ĐVT") + '</td>';
            html += '    </tr>';
            // 12. Bình quân (?)
            html += '    <tr>';
            html += '      <td class="col-label"><div class="label-flex"><span>Bình quân</span><span class="help-circle">?</span></div></td>';
            html += '      <td class="col-val c-green">' + (st.avgYield > 0 ? fmtKgWithComma(st.avgYield, 1) : "0") + '</td>';
            html += '      <td class="col-unit">KG/' + escapeHtml(ticket.areaUnit || "ĐVT") + '</td>';
            html += '    </tr>';
            // 13. Ghi chú
            html += '    <tr onclick="App.openEditFieldModal(\'note\')">';
            html += '      <td class="col-label">Ghi chú</td>';
            html += '      <td class="col-val" style="font-size:14px;font-weight:500;color:#37474F;">' + escapeHtml(ticket.note || "") + '</td>';
            html += '      <td class="col-unit"><span class="help-circle" style="border-color:#263238;color:#263238;">i</span></td>';
            html += '    </tr>';
            html += '  </table>';
            html += '</section>';
        }

        // Thanh điều chỉnh bố cục bảng cân (5 v 5 v 1 v [XEM]   🔍 Tìm  ⏬ Ẩn  ⏫ Hiện)
        html += '<section class="grid-config-card">';
        html += '  <div class="grid-config-left">';
        html += '    <select id="selRows" class="cfg-select">';
        [5, 6, 8, 10].forEach(function (r) {
            html += '<option value="' + r + '"' + (rowsPerCol === r ? ' selected' : '') + '>' + r + '</option>';
        });
        html += '    </select>';
        html += '    <select id="selCols" class="cfg-select">';
        [4, 5, 6].forEach(function (c) {
            html += '<option value="' + c + '"' + (colsPerTable === c ? ' selected' : '') + '>' + c + '</option>';
        });
        html += '    </select>';
        html += '    <select id="selDec" class="cfg-select">';
        [1, 2, 0].forEach(function (d) {
            html += '<option value="' + d + '"' + (decimals === d ? ' selected' : '') + '>' + d + '</option>';
        });
        html += '    </select>';
        html += '    <button class="btn-xem" onclick="App.applyGridConfig()">XEM</button>';
        html += '  </div>';
        html += '  <div class="grid-config-right">';
        html += '    <button class="cfg-action-link" onclick="App.promptSearchBag()"><span class="orange-ico">🔍</span><span>Tìm</span></button>';
        html += '    <button class="cfg-action-link" onclick="App.setSummaryCollapsed(true)"><span class="orange-ico">︾</span><span>Ẩn</span></button>';
        html += '    <button class="cfg-action-link" onclick="App.setSummaryCollapsed(false)"><span class="orange-ico">︽</span><span>Hiện</span></button>';
        html += '  </div>';
        html += '</section>';

        // Các Bảng Lưới Cân (25 bao / bảng)
        var bags = ticket.bags || [];
        var totalTables = Math.max(1, Math.ceil(bags.length / bagsPerTable));

        for (var tIdx = 0; tIdx < totalTables; tIdx++) {
            var startBagIdx = tIdx * bagsPerTable; // 0, 25, 50...
            var endBagNum = (tIdx + 1) * bagsPerTable; // 25, 50, 75...
            var tableSumTenths = 0;
            var colSumsTenths = [];

            for (var c = 0; c < colsPerTable; c++) {
                var colTenths = 0;
                for (var r = 0; r < rowsPerCol; r++) {
                    var bIdx = startBagIdx + c * rowsPerCol + r;
                    if (bIdx < bags.length) {
                        var wTenths = Math.round((Number(bags[bIdx]) || 0) * 10);
                        colTenths += wTenths;
                        tableSumTenths += wTenths;
                    }
                }
                colSumsTenths.push(colTenths);
            }

            var tableSumStr = (tableSumTenths / 10).toFixed(decimals);

            html += '<section class="bag-sheet-card">';
            html += '  <div class="sheet-top-bar">';
            html += '    <span class="sheet-top-sum">' + tableSumStr + '</span>';
            html += '    <button class="orange-icon-btn" onclick="App.scrollToTop()"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#F57C00" stroke-width="2.4"><polyline points="17 11 12 6 7 11"/><polyline points="17 17 12 12 7 17"/></svg></button>';
            html += '  </div>';

            html += '  <table class="bag-grid-table">';
            // Header các cột: 5, 10, 15, 20, 25 (hoặc 30, 35, 40, 45, 50...)
            html += '    <thead><tr>';
            for (var c = 0; c < colsPerTable; c++) {
                var colLabelNum = startBagIdx + (c + 1) * rowsPerCol;
                html += '<th><span class="col-badge">' + colLabelNum + '</span></th>';
            }
            html += '    </tr></thead>';

            // Các dòng khối lượng bao (điền theo cột từ trên xuống dưới)
            html += '    <tbody>';
            for (var r = 0; r < rowsPerCol; r++) {
                html += '<tr>';
                for (var c = 0; c < colsPerTable; c++) {
                    var bIdx = startBagIdx + c * rowsPerCol + r;
                    var hasVal = bIdx < bags.length;
                    var cellText = hasVal ? fmtCellComma(bags[bIdx], decimals) : "—";
                    var cls = "bag-cell";
                    if (!hasVal) cls += " empty-cell";
                    if (keypadOpen && editingBagIndex === bIdx) cls += " active-cell";
                    if (bagSearchQuery && hasVal && cellText.indexOf(bagSearchQuery) !== -1) {
                        cls += " highlight-search";
                    }
                    html += '<td class="' + cls + '" onclick="App.openKeypadForBag(' + bIdx + ')">' + cellText + '</td>';
                }
                html += '</tr>';
            }

            // Dòng tổng cột
            html += '      <tr class="col-sum-row">';
            for (var c = 0; c < colsPerTable; c++) {
                html += '<td>' + (colSumsTenths[c] / 10).toFixed(decimals) + '</td>';
            }
            html += '      </tr>';
            html += '    </tbody>';
            html += '  </table>';

            // Chân bảng: Tổng bảng màu tím bên trái, nhãn đỏ [1 - 25] bên phải
            html += '  <div class="sheet-bottom-bar">';
            html += '    <span class="sheet-bottom-sum">' + tableSumStr + '</span>';
            html += '    <span class="sheet-range-badge">' + (startBagIdx + 1) + ' - ' + endBagNum + '</span>';
            html += '  </div>';
            html += '</section>';
        }

        html += '</main>';

        // Nút mũi tên xanh cuộn lên đầu trang
        html += '<button class="fab-scroll-top" onclick="App.scrollToTop()" title="Lên đầu trang">';
        html += '  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.4"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>';
        html += '</button>';

        // Thanh công cụ cố định dưới đáy: Chia sẻ | Xuất Excel | NHẬP DỮ LIỆU | In | Lên/Xuống
        html += '<div class="detail-bottom-bar">';
        html += '  <button class="circle-action-btn" onclick="App.shareTicket()" title="Chia sẻ phiếu cân">';
        html += '    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#8E24AA" stroke-width="2.2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>';
        html += '  </button>';
        html += '  <button class="circle-action-btn circle-excel-btn" onclick="App.openExportTicketExcelModal()" title="Xuất ra file Excel (.xlsx)">';
        html += '    <span style="font-size:12.5px;font-weight:800;color:#1D6F42;letter-spacing:-0.3px;">XLS</span>';
        html += '  </button>';
        html += '  <button class="btn-nhap-du-lieu" onclick="App.openWeighingScreen()">';
        html += '    <svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor"><circle cx="6" cy="5" r="2"/><circle cx="12" cy="5" r="2"/><circle cx="18" cy="5" r="2"/><circle cx="6" cy="10" r="2"/><circle cx="12" cy="10" r="2"/><circle cx="18" cy="10" r="2"/><circle cx="6" cy="15" r="2"/><circle cx="12" cy="15" r="2"/><circle cx="18" cy="15" r="2"/><circle cx="12" cy="20" r="2"/></svg>';
        html += '    <span>NHẬP DỮ LIỆU</span>';
        html += '  </button>';
        html += '  <button class="circle-action-btn" onclick="App.printCurrentTicket()" title="In phiếu cân">';
        html += '    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#1580D8" stroke-width="2.1"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>';
        html += '  </button>';
        html += '  <button class="circle-action-btn" onclick="App.scrollToBottom()" title="Xuống cuối trang">';
        html += '    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#455A64" stroke-width="2.2"><polyline points="17 11 12 6 7 11"/><polyline points="17 17 12 12 7 17"/></svg>';
        html += '  </button>';
        html += '</div>';

        appRoot.innerHTML = html;
    }

    // ==================== BÀN PHÍM NHẬP DỮ LIỆU NHANH (CHUYÊN DỤNG CÂN LÚA) ====================
    function openKeypadForBag(bagIdx) {
        var ticket = getTicketById(currentTicketId);
        if (!ticket) return;
        haptic(15);
        keypadOpen = true;
        if (bagIdx > ticket.bags.length) {
            bagIdx = ticket.bags.length;
        }
        editingBagIndex = bagIdx;
        keypadBuffer = "";
        renderKeypadModal();
    }

    function openKeypadAtEnd() {
        var ticket = getTicketById(currentTicketId);
        if (!ticket) return;
        openKeypadForBag(ticket.bags.length);
    }

    function renderKeypadModal() {
        var modal = document.getElementById("keypadModal");
        var ticket = getTicketById(currentTicketId);
        if (!modal || !ticket || !keypadOpen) {
            if (modal) modal.classList.remove("show");
            return;
        }
        modal.classList.add("show");

        var bags = ticket.bags || [];
        var isNewBag = editingBagIndex >= bags.length;
        var currentVal = !isNewBag ? bags[editingBagIndex] : null;
        var displayVal = keypadBuffer !== "" ? keypadBuffer.replace(".", ",") : (currentVal !== null ? fmtCellComma(currentVal, 1) : "0,0");

        var rowsPerCol = Number(ticket.rowsPerCol) || 5;
        var colsPerTable = Number(ticket.colsPerTable) || 5;
        var bagsPerTable = rowsPerCol * colsPerTable;
        var tableNum = Math.floor(editingBagIndex / bagsPerTable) + 1;
        var colNum = (Math.floor(editingBagIndex / rowsPerCol) + 1) * rowsPerCol;
        var rowNum = (editingBagIndex % rowsPerCol) + 1;

        var html = '<div class="keypad-sheet" onclick="event.stopPropagation()">';
        html += '  <div class="keypad-header">';
        html += '    <span class="keypad-bag-badge">Bao #' + (editingBagIndex + 1) + ' (Bảng ' + tableNum + ' • Cột ' + colNum + ' • Dòng ' + rowNum + ')</span>';
        html += '    <button class="btn-cancel" style="padding:5px 12px;" onclick="App.closeKeypad()">Đóng ✕</button>';
        html += '  </div>';

        // Hiển thị 6 bao gần nhất để dễ đối chiếu
        html += '  <div class="keypad-history">';
        var startH = Math.max(0, editingBagIndex - 4);
        var endH = Math.min(bags.length, editingBagIndex + 2);
        for (var i = startH; i <= endH; i++) {
            var lbl = i < bags.length ? ('#' + (i + 1) + ': ' + fmtCellComma(bags[i], 1)) : ('#' + (i + 1) + ': Mới');
            html += '<span class="history-chip' + (i === editingBagIndex ? ' current' : '') + '" onclick="App.openKeypadForBag(' + i + ')">' + lbl + '</span>';
        }
        html += '  </div>';

        html += '  <div class="keypad-display-row">';
        html += '    <div>';
        html += '      <div class="keypad-hint">' + (isNewBag ? 'Nhập bao mới (VD: 646 → 64,6 kg)' : 'Đang sửa bao #' + (editingBagIndex + 1)) + '</div>';
        html += '      <label style="font-size:12px;color:#1580D8;display:inline-flex;align-items:center;gap:4px;margin-top:3px;">';
        html += '        <input type="checkbox" ' + (autoDecimalMode ? 'checked' : '') + ' onchange="App.toggleAutoDecimal(this.checked)"/> Tự động thêm dấu phẩy & nhảy ô (3 số)';
        html += '      </label>';
        html += '    </div>';
        html += '    <div class="keypad-value">' + escapeHtml(displayVal) + ' <span style="font-size:14px;color:#546E7A;">kg</span></div>';
        html += '  </div>';

        html += '  <div class="keypad-grid">';
        html += '    <button class="key-btn" onclick="App.onKeyPress(\'7\')">7</button>';
        html += '    <button class="key-btn" onclick="App.onKeyPress(\'8\')">8</button>';
        html += '    <button class="key-btn" onclick="App.onKeyPress(\'9\')">9</button>';
        html += '    <button class="key-btn key-del" onclick="App.onKeyPress(\'BS\')">⌫</button>';

        html += '    <button class="key-btn" onclick="App.onKeyPress(\'4\')">4</button>';
        html += '    <button class="key-btn" onclick="App.onKeyPress(\'5\')">5</button>';
        html += '    <button class="key-btn" onclick="App.onKeyPress(\'6\')">6</button>';
        if (!isNewBag) {
            html += '    <button class="key-btn key-del" style="font-size:13px;" onclick="App.deleteBagAt(' + editingBagIndex + ')">Xóa bao</button>';
        } else {
            html += '    <button class="key-btn key-func" onclick="App.onKeyPress(\'CLR\')">C</button>';
        }

        html += '    <button class="key-btn" onclick="App.onKeyPress(\'1\')">1</button>';
        html += '    <button class="key-btn" onclick="App.onKeyPress(\'2\')">2</button>';
        html += '    <button class="key-btn" onclick="App.onKeyPress(\'3\')">3</button>';
        html += '    <button class="key-btn key-enter" onclick="App.commitKeypadValue()"><span>LƯU</span><span style="font-size:12px;font-weight:400;">Tiếp ➔</span></button>';

        html += '    <button class="key-btn key-func" onclick="App.stepBag(-1)">◀ Trước</button>';
        html += '    <button class="key-btn" onclick="App.onKeyPress(\'0\')">0</button>';
        html += '    <button class="key-btn" onclick="App.onKeyPress(\'.\')">,</button>';
        html += '  </div>';
        html += '</div>';

        modal.innerHTML = html;
    }

    function onKeyPress(key) {
        haptic(15);
        if (key === "CLR") {
            keypadBuffer = "";
            renderKeypadModal();
            return;
        }
        if (key === "BS") {
            keypadBuffer = keypadBuffer.slice(0, -1);
            renderKeypadModal();
            return;
        }
        if (key === ".") {
            if (keypadBuffer.indexOf(".") === -1) {
                keypadBuffer = (keypadBuffer === "" ? "0" : keypadBuffer) + ".";
            }
            renderKeypadModal();
            return;
        }

        // Nhập chữ số 0-9
        if (keypadBuffer.length >= 6) return;
        keypadBuffer += key;

        // Nếu bật chế độ tự động dấu phẩy khi nhập đủ 3 chữ số không có dấu chấm (VD: "646" -> 64.6 kg và lưu luôn!)
        if (autoDecimalMode && keypadBuffer.indexOf(".") === -1 && keypadBuffer.length === 3) {
            var numVal = Number(keypadBuffer) / 10;
            if (numVal >= 10 && numVal <= 150) {
                keypadBuffer = numVal.toFixed(1);
                commitKeypadValue();
                return;
            }
        }
        renderKeypadModal();
    }

    function commitKeypadValue() {
        var ticket = getTicketById(currentTicketId);
        if (!ticket) return;
        haptic(25);

        if (keypadBuffer === "") {
            // Nếu chưa gõ gì mà bấm Lưu -> nhảy sang bao tiếp theo
            if (editingBagIndex < ticket.bags.length) {
                editingBagIndex++;
                renderKeypadModal();
                renderDetailScreen();
            }
            return;
        }

        var val = parseFloat(keypadBuffer.replace(",", "."));
        if (isNaN(val) || val <= 0) {
            showToast("Khối lượng bao không hợp lệ!");
            return;
        }
        // Nếu người dùng nhập 3 chữ số lớn hơn 150 (VD 646 mà tắt autojump), tự chia 10
        if (val >= 150 && keypadBuffer.indexOf(".") === -1) {
            val = val / 10;
        }
        val = Number(val.toFixed(1));

        if (editingBagIndex < ticket.bags.length) {
            ticket.bags[editingBagIndex] = val;
        } else {
            ticket.bags.push(val);
        }

        saveDatabase();
        editingBagIndex++;
        keypadBuffer = "";
        renderDetailScreen();
        renderKeypadModal();
    }

    function deleteBagAt(idx) {
        var ticket = getTicketById(currentTicketId);
        if (!ticket || idx < 0 || idx >= ticket.bags.length) return;
        haptic(30);
        ticket.bags.splice(idx, 1);
        if (editingBagIndex > ticket.bags.length) {
            editingBagIndex = ticket.bags.length;
        }
        keypadBuffer = "";
        saveDatabase();
        renderDetailScreen();
        renderKeypadModal();
        showToast("Đã xóa bao #" + (idx + 1));
    }

    // ==================== CÁC HỘP THOẠI CHỈNH SỬA (MODALS) ====================
    function showCustomDialog(htmlContent) {
        var dlg = document.getElementById("dialogModal");
        if (!dlg) return;
        dlg.innerHTML = '<div class="dialog-card" onclick="event.stopPropagation()">' + htmlContent + '</div>';
        dlg.classList.add("show");
    }

    function closeDialog() {
        var dlg = document.getElementById("dialogModal");
        if (dlg) dlg.classList.remove("show");
    }

    // Chỉnh sửa các dòng trong bảng tổng hợp 13 dòng
    function openEditFieldModal(field) {
        var ticket = getTicketById(currentTicketId);
        if (!ticket) return;
        haptic(15);

        var html = "";
        if (field === "price") {
            html += '<div class="dialog-title">Nhập Đơn Giá (Đ/KG)</div>';
            html += '<div class="form-group">';
            html += '  <label>Đơn giá lúa (VNĐ / 1 kg):</label>';
            html += '  <input id="inpFieldVal" type="number" class="form-input" value="' + (ticket.pricePerKg || 0) + '" />';
            html += '  <div class="quick-chips">';
            [6000, 6100, 6300, 6500, 6600, 6800, 7000, 7200, 7500, 8000].forEach(function (p) {
                html += '<button type="button" class="quick-chip" onclick="document.getElementById(\'inpFieldVal\').value=' + p + '">' + fmtInt(p) + '</button>';
            });
            html += '  </div>';
            html += '</div>';
            html += '<div class="dialog-actions">';
            html += '  <button class="btn-cancel" onclick="App.closeDialog()">Hủy</button>';
            html += '  <button class="btn-save" onclick="App.saveFieldVal(\'price\')">Lưu</button>';
            html += '</div>';
        } else if (field === "tare") {
            html += '<div class="dialog-title">Cài đặt Trừ Bì (KG)</div>';
            html += '<div class="form-group">';
            html += '  <label>Nhập số KG trừ bì trực tiếp:</label>';
            html += '  <input id="inpFieldVal" type="number" step="0.1" class="form-input" value="' + (ticket.tareKg || 0) + '" />';
            html += '</div>';
            html += '<div class="form-group">';
            html += '  <label>Hoặc tính nhanh theo định mức (Số bao / 1 kg bì):</label>';
            html += '  <div class="quick-chips">';
            var bagCount = (ticket.bags || []).length;
            [0, 7, 8, 9, 10, 12, 15].forEach(function (rate) {
                var calcKg = rate > 0 ? (bagCount / rate).toFixed(1) : "0.0";
                var lbl = rate === 0 ? "Không trừ (0 kg)" : (rate + " bao/kg (" + calcKg + " kg)");
                html += '<button type="button" class="quick-chip" onclick="document.getElementById(\'inpFieldVal\').value=' + calcKg + '">' + lbl + '</button>';
            });
            html += '  </div>';
            html += '</div>';
            html += '<div class="dialog-actions">';
            html += '  <button class="btn-cancel" onclick="App.closeDialog()">Hủy</button>';
            html += '  <button class="btn-save" onclick="App.saveFieldVal(\'tare\')">Lưu</button>';
            html += '</div>';
        } else if (field === "deduction") {
            html += '<div class="dialog-title">Nhập Khấu Hao (KG)</div>';
            html += '<div class="form-group">';
            html += '  <label>Số KG khấu hao (tạp chất / độ ẩm):</label>';
            html += '  <input id="inpFieldVal" type="number" step="0.1" class="form-input" value="' + (ticket.deductionKg || 0) + '" />';
            html += '</div>';
            html += '<div class="dialog-actions">';
            html += '  <button class="btn-cancel" onclick="App.closeDialog()">Hủy</button>';
            html += '  <button class="btn-save" onclick="App.saveFieldVal(\'deduction\')">Lưu</button>';
            html += '</div>';
        } else if (field === "deposit") {
            html += '<div class="dialog-title">Nhập Tiền Đặt Cọc (Đ)</div>';
            html += '<div class="form-group">';
            html += '  <label>Số tiền đặt cọc trước (VNĐ):</label>';
            html += '  <input id="inpFieldVal" type="number" class="form-input" value="' + (ticket.deposit || 0) + '" />';
            html += '  <div class="quick-chips">';
            [0, 5000000, 10000000, 20000000, 50000000].forEach(function (m) {
                html += '<button type="button" class="quick-chip" onclick="document.getElementById(\'inpFieldVal\').value=' + m + '">' + fmtInt(m) + '</button>';
            });
            html += '  </div>';
            html += '</div>';
            html += '<div class="dialog-actions">';
            html += '  <button class="btn-cancel" onclick="App.closeDialog()">Hủy</button>';
            html += '  <button class="btn-save" onclick="App.saveFieldVal(\'deposit\')">Lưu</button>';
            html += '</div>';
        } else if (field === "paid") {
            var st = calcTicketStats(ticket);
            html += '<div class="dialog-title">Nhập Số Tiền Đã Trả (Đ)</div>';
            html += '<div class="form-group">';
            html += '  <label>Số tiền đã thanh toán (VNĐ):</label>';
            html += '  <input id="inpFieldVal" type="number" class="form-input" value="' + (ticket.paid || 0) + '" />';
            html += '  <div class="quick-chips">';
            html += '    <button type="button" class="quick-chip" onclick="document.getElementById(\'inpFieldVal\').value=0">0 đ (Chưa trả)</button>';
            html += '    <button type="button" class="quick-chip" onclick="document.getElementById(\'inpFieldVal\').value=' + Math.max(0, st.totalAmount - st.deposit) + '">Trả đủ (' + fmtInt(Math.max(0, st.totalAmount - st.deposit)) + ' đ)</button>';
            html += '  </div>';
            html += '</div>';
            html += '<div class="dialog-actions">';
            html += '  <button class="btn-cancel" onclick="App.closeDialog()">Hủy</button>';
            html += '  <button class="btn-save" onclick="App.saveFieldVal(\'paid\')">Lưu</button>';
            html += '</div>';
        } else if (field === "area") {
            html += '<div class="dialog-title">Nhập Diện Tích Ruộng</div>';
            html += '<div class="form-group">';
            html += '  <label>Diện tích canh tác:</label>';
            html += '  <input id="inpFieldVal" type="number" step="0.1" class="form-input" value="' + (ticket.area || 0) + '" />';
            html += '</div>';
            html += '<div class="form-group">';
            html += '  <label>Đơn vị tính (Công, Ha, Mẫu, ĐVT):</label>';
            html += '  <input id="inpAreaUnit" type="text" class="form-input" value="' + escapeHtml(ticket.areaUnit || "ĐVT") + '" />';
            html += '</div>';
            html += '<div class="dialog-actions">';
            html += '  <button class="btn-cancel" onclick="App.closeDialog()">Hủy</button>';
            html += '  <button class="btn-save" onclick="App.saveFieldVal(\'area\')">Lưu</button>';
            html += '</div>';
        } else if (field === "note") {
            html += '<div class="dialog-title">Ghi Chú Phiếu Cân</div>';
            html += '<div class="form-group">';
            html += '  <label>Nội dung ghi chú:</label>';
            html += '  <input id="inpFieldVal" type="text" class="form-input" value="' + escapeHtml(ticket.note || "") + '" placeholder="Nhập ghi chú..." />';
            html += '</div>';
            html += '<div class="dialog-actions">';
            html += '  <button class="btn-cancel" onclick="App.closeDialog()">Hủy</button>';
            html += '  <button class="btn-save" onclick="App.saveFieldVal(\'note\')">Lưu</button>';
            html += '</div>';
        }

        showCustomDialog(html);
    }

    function saveFieldVal(field) {
        var ticket = getTicketById(currentTicketId);
        var inp = document.getElementById("inpFieldVal");
        if (!ticket || !inp) return;

        var raw = inp.value;
        if (field === "price") ticket.pricePerKg = Math.max(0, Number(raw) || 0);
        else if (field === "tare") {
            ticket.tareMode = "direct";
            ticket.tareKg = Math.max(0, Number(raw) || 0);
        }
        else if (field === "deduction") ticket.deductionKg = Math.max(0, Number(raw) || 0);
        else if (field === "deposit") ticket.deposit = Math.max(0, Number(raw) || 0);
        else if (field === "paid") ticket.paid = Math.max(0, Number(raw) || 0);
        else if (field === "area") {
            ticket.area = Math.max(0, Number(raw) || 0);
            var uInp = document.getElementById("inpAreaUnit");
            if (uInp && uInp.value.trim()) ticket.areaUnit = uInp.value.trim();
        }
        else if (field === "note") ticket.note = raw.trim();

        saveDatabase();
        closeDialog();
        renderDetailScreen();
    }

    // Đọc số tiền bằng tiếng Việt
    function speakMoneyAmount(amount) {
        haptic(20);
        var words = window.readMoneyVietnamese(amount);
        showToast("🔊 " + words);
        try {
            if (window.AndroidBridge && typeof window.AndroidBridge.speakVietnamese === "function") {
                window.AndroidBridge.speakVietnamese(words);
            } else if ("speechSynthesis" in window) {
                var utter = new SpeechSynthesisUtterance(words);
                utter.lang = "vi-VN";
                window.speechSynthesis.cancel();
                window.speechSynthesis.speak(utter);
            }
        } catch (e) {}
    }

    // Tạo hoặc sửa nhóm
    function openNewGroupModal() {
        var html = '<div class="dialog-title">Tạo Nhóm / Mùa Vụ Mới</div>';
        html += '<div class="form-group"><label>Tên nhóm (VD: 2026, Đông Xuân, Hè Thu):</label>';
        html += '<input id="inpGrpName" type="text" class="form-input" placeholder="Nhập tên nhóm..." /></div>';
        html += '<div class="form-group"><label>Số điện thoại liên hệ (tùy chọn):</label>';
        html += '<input id="inpGrpPhone" type="tel" class="form-input" placeholder="09xx..." /></div>';
        html += '<div class="dialog-actions">';
        html += '<button class="btn-cancel" onclick="App.closeDialog()">Hủy</button>';
        html += '<button class="btn-save" onclick="App.saveNewGroup()">Tạo nhóm</button>';
        html += '</div>';
        showCustomDialog(html);
    }

    function saveNewGroup() {
        var nameInp = document.getElementById("inpGrpName");
        var phoneInp = document.getElementById("inpGrpPhone");
        if (!nameInp || !nameInp.value.trim()) {
            showToast("Vui lòng nhập tên nhóm!");
            return;
        }
        db.groups.unshift({
            id: "grp_" + Date.now(),
            name: nameInp.value.trim(),
            phone: phoneInp ? phoneInp.value.trim() : "",
            collapsed: false
        });
        saveDatabase();
        closeDialog();
        renderHomeScreen();
        showToast("Đã tạo nhóm mới!");
    }

    function openEditGroupModal(grpId) {
        var grp = getGroupById(grpId);
        if (!grp) return;
        var html = '<div class="dialog-title">Sửa Thông Tin Nhóm</div>';
        html += '<div class="form-group"><label>Tên nhóm:</label>';
        html += '<input id="inpGrpName" type="text" class="form-input" value="' + escapeHtml(grp.name) + '" /></div>';
        html += '<div class="form-group"><label>Số điện thoại:</label>';
        html += '<input id="inpGrpPhone" type="tel" class="form-input" value="' + escapeHtml(grp.phone || "") + '" placeholder="Nhập SĐT..." /></div>';
        html += '<div class="dialog-actions">';
        html += '<button class="btn-cancel" onclick="App.closeDialog()">Hủy</button>';
        html += '<button class="btn-save" onclick="App.saveEditGroup(\'' + grp.id + '\')">Lưu</button>';
        html += '</div>';
        showCustomDialog(html);
    }

    function saveEditGroup(grpId) {
        var grp = getGroupById(grpId);
        var nameInp = document.getElementById("inpGrpName");
        var phoneInp = document.getElementById("inpGrpPhone");
        if (!grp || !nameInp || !nameInp.value.trim()) return;
        grp.name = nameInp.value.trim();
        grp.phone = phoneInp ? phoneInp.value.trim() : "";
        saveDatabase();
        closeDialog();
        renderHomeScreen();
        showToast("Đã cập nhật nhóm!");
    }

    function deleteGroup(grpId) {
        var grp = getGroupById(grpId);
        if (!grp) return;
        var html = '<div class="dialog-title">Xác nhận xóa nhóm</div>';
        html += '<p style="font-size:15px;color:#37474F;margin-bottom:14px;">Bạn có chắc muốn xóa nhóm <b>' + escapeHtml(grp.name) + '</b> và các phiếu cân bên trong?</p>';
        html += '<div class="dialog-actions">';
        html += '<button class="btn-cancel" onclick="App.closeDialog()">Hủy</button>';
        html += '<button class="btn-save" style="background:#E53935;" onclick="App.confirmDeleteGroup(\'' + grp.id + '\')">Xóa</button>';
        html += '</div>';
        showCustomDialog(html);
    }

    function confirmDeleteGroup(grpId) {
        db.groups = db.groups.filter(function (g) { return g.id !== grpId; });
        db.tickets = db.tickets.filter(function (t) { return t.groupId !== grpId; });
        saveDatabase();
        closeDialog();
        renderHomeScreen();
        showToast("Đã xóa nhóm!");
    }

    function callGroupPhone(grpId) {
        var grp = getGroupById(grpId);
        if (!grp) return;
        if (grp.phone && grp.phone.trim()) {
            if (window.AndroidBridge && typeof window.AndroidBridge.dialPhone === "function") {
                window.AndroidBridge.dialPhone(grp.phone.trim());
            } else {
                window.location.href = "tel:" + grp.phone.trim();
            }
        } else {
            openEditGroupModal(grpId);
            showToast("Hãy nhập số điện thoại để gọi!");
        }
    }

    // Tạo phiếu cân mới
    function openNewTicketModal(defaultGroupId) {
        var now = new Date();
        var yyyy = now.getFullYear();
        var mm = String(now.getMonth() + 1).padStart(2, "0");
        var dd = String(now.getDate()).padStart(2, "0");
        var hh = String(now.getHours()).padStart(2, "0");
        var min = String(now.getMinutes()).padStart(2, "0");

        var html = '<div class="dialog-title">Tạo Phiếu Cân Lúa Mới</div>';
        html += '<div class="form-group"><label>Tên chủ ruộng / Mã phiếu:</label>';
        html += '<input id="inpTkName" type="text" class="form-input" placeholder="VD: Anh Bảy, 2026V3..." /></div>';
        html += '<div class="form-group"><label>Thuộc Nhóm / Vụ mùa:</label>';
        html += '<select id="inpTkGroup" class="form-input">';
        db.groups.forEach(function (g) {
            html += '<option value="' + g.id + '"' + (g.id === defaultGroupId ? ' selected' : '') + '>' + escapeHtml(g.name) + '</option>';
        });
        html += '</select></div>';
        html += '<div class="form-group"><label>Đơn giá (Đ/KG):</label>';
        html += '<input id="inpTkPrice" type="number" class="form-input" value="6500" /></div>';
        html += '<div class="form-group"><label>Ngày cân:</label>';
        html += '<input id="inpTkDate" type="date" class="form-input" value="' + yyyy + '-' + mm + '-' + dd + '" />';
        html += '<input id="inpTkTime" type="hidden" value="' + hh + ':' + min + '" /></div>';
        html += '<div class="dialog-actions">';
        html += '<button class="btn-cancel" onclick="App.closeDialog()">Hủy</button>';
        html += '<button class="btn-save" onclick="App.saveNewTicket()">Mở phiếu cân</button>';
        html += '</div>';
        showCustomDialog(html);
    }

    function saveNewTicket() {
        var nameInp = document.getElementById("inpTkName");
        var grpInp = document.getElementById("inpTkGroup");
        var priceInp = document.getElementById("inpTkPrice");
        var dateInp = document.getElementById("inpTkDate");
        var timeInp = document.getElementById("inpTkTime");

        if (!nameInp || !nameInp.value.trim()) {
            showToast("Vui lòng nhập tên phiếu cân!");
            return;
        }
        var newId = "tk_" + Date.now();
        var newTicket = {
            id: newId,
            groupId: grpInp ? grpInp.value : (db.groups[0] ? db.groups[0].id : "grp_default"),
            name: nameInp.value.trim(),
            productType: "Lúa",
            date: dateInp ? dateInp.value : "2026-10-22",
            time: timeInp ? timeInp.value : "09:00",
            tareKg: 0.0,
            tareMode: "direct",
            tareRate: 0,
            deductionKg: 0.0,
            pricePerKg: priceInp ? (Number(priceInp.value) || 0) : 6500,
            deposit: 0,
            paid: 0,
            area: 0,
            areaUnit: "ĐVT",
            note: "",
            rowsPerCol: 5,
            colsPerTable: 5,
            decimals: 1,
            bags: []
        };
        db.tickets.unshift(newTicket);
        saveDatabase();
        closeDialog();
        currentTicketId = newId;
        renderDetailScreen();
        openKeypadAtEnd();
    }

    // Danh sách các phiếu trong 1 nhóm khi nhấn vào thẻ nhóm ở chế độ Cards
    function openGroupTicketsModal(grpId) {
        var grp = getGroupById(grpId);
        if (!grp) return;
        var st = calcGroupStats(grpId);
        var html = '<div class="dialog-title">Danh sách phiếu - ' + escapeHtml(grp.name) + '</div>';
        if (st.tickets.length === 0) {
            html += '<p style="padding:12px 0;color:#607D8B;">Chưa có phiếu cân nào trong nhóm này.</p>';
        } else {
            html += '<div style="max-height:320px;overflow-y:auto;">';
            st.tickets.forEach(function (t) {
                var tst = calcTicketStats(t);
                html += '<div class="ticket-list-item" style="padding:12px 4px;" onclick="App.closeDialog();App.openTicketDetail(\'' + t.id + '\')">';
                html += '  <div>';
                html += '    <div style="font-weight:700;color:#094679;font-size:16px;">' + escapeHtml(t.name) + '</div>';
                html += '    <div style="font-size:12.5px;color:#607D8B;">' + escapeHtml(t.date) + ' • ' + tst.bagCount + ' bao • ' + fmtKgWithComma(tst.totalKg, 1) + ' kg</div>';
                html += '  </div>';
                html += '  <div style="text-align:right;">';
                html += '    <div style="font-weight:700;color:#E64A19;font-size:15.5px;">' + fmtInt(tst.totalAmount) + ' đ</div>';
                html += '    <span style="font-size:12px;color:#1580D8;">Xem chi tiết ➔</span>';
                html += '  </div>';
                html += '</div>';
            });
            html += '</div>';
        }
        html += '<div class="dialog-actions" style="flex-wrap:wrap;gap:8px;">';
        html += '  <button class="btn-cancel" onclick="App.closeDialog()">Đóng</button>';
        html += '  <button class="btn-save" style="background:#1D6F42;" onclick="App.closeDialog();App.openExportGroupExcelModal(\'' + grp.id + '\')">📊 Xuất Excel</button>';
        html += '  <button class="btn-save" onclick="App.closeDialog();App.openNewTicketModal(\'' + grp.id + '\')">+ Tạo phiếu mới</button>';
        html += '</div>';
        showCustomDialog(html);
    }

    function openEditTicketMetaModal() {
        var ticket = getTicketById(currentTicketId);
        if (!ticket) return;
        var html = '<div class="dialog-title">Thông Tin Phiếu Cân</div>';
        html += '<div class="form-group"><label>Tên phiếu cân:</label>';
        html += '<input id="inpMetaName" type="text" class="form-input" value="' + escapeHtml(ticket.name) + '" /></div>';
        html += '<div class="form-group"><label>Loại nông sản:</label>';
        html += '<input id="inpMetaProduct" type="text" class="form-input" value="' + escapeHtml(ticket.productType || "Lúa") + '" /></div>';
        html += '<div class="form-group"><label>Nhóm:</label><select id="inpMetaGroup" class="form-input">';
        db.groups.forEach(function (g) {
            html += '<option value="' + g.id + '"' + (g.id === ticket.groupId ? ' selected' : '') + '>' + escapeHtml(g.name) + '</option>';
        });
        html += '</select></div>';
        html += '<div class="form-group"><label>Ngày cân:</label>';
        html += '<input id="inpMetaDate" type="date" class="form-input" value="' + escapeHtml(ticket.date) + '" /></div>';
        html += '<div class="dialog-actions" style="justify-content:space-between;">';
        html += '  <button class="btn-cancel" style="background:#FFEBEE;color:#C62828;" onclick="App.deleteCurrentTicket()">Xóa phiếu</button>';
        html += '  <div style="display:flex;gap:8px;">';
        html += '    <button class="btn-cancel" onclick="App.closeDialog()">Hủy</button>';
        html += '    <button class="btn-save" onclick="App.saveTicketMeta()">Lưu</button>';
        html += '  </div>';
        html += '</div>';
        showCustomDialog(html);
    }

    function saveTicketMeta() {
        var ticket = getTicketById(currentTicketId);
        if (!ticket) return;
        var n = document.getElementById("inpMetaName");
        var p = document.getElementById("inpMetaProduct");
        var g = document.getElementById("inpMetaGroup");
        var d = document.getElementById("inpMetaDate");
        if (n && n.value.trim()) ticket.name = n.value.trim();
        if (p && p.value.trim()) ticket.productType = p.value.trim();
        if (g && g.value) ticket.groupId = g.value;
        if (d && d.value) ticket.date = d.value;
        saveDatabase();
        closeDialog();
        renderDetailScreen();
    }

    function deleteCurrentTicket() {
        var ticket = getTicketById(currentTicketId);
        if (!ticket) return;
        if (!Array.isArray(db.trash)) db.trash = [];
        db.trash.unshift(ticket);
        db.tickets = db.tickets.filter(function (t) { return t.id !== ticket.id; });
        saveDatabase();
        closeDialog();
        renderHomeScreen();
        showToast("Đã chuyển phiếu cân vào Thùng rác!");
    }

    // In & Chia sẻ phiếu cân
    function shareTicket() {
        var ticket = getTicketById(currentTicketId);
        if (!ticket) return;
        var st = calcTicketStats(ticket);
        var text = "🌾 PHIẾU CÂN LÚA: " + ticket.name.toUpperCase() + "\n" +
                   "📅 Ngày: " + formatDisplayDateTime(ticket.date, ticket.time) + "\n" +
                   "------------------------\n" +
                   "• Tổng KL: " + fmtKgWithComma(st.totalKg, 1) + " KG\n" +
                   "• Tổng số bao: " + st.bagCount + " bao\n" +
                   "• Trừ bì: " + st.tareKg.toFixed(1) + " KG\n" +
                   "• Khấu hao: " + st.deductionKg.toFixed(1) + " KG\n" +
                   "• KL còn lại: " + fmtKgWithComma(st.netKg, 1) + " KG\n" +
                   "• Đơn giá: " + fmtInt(st.pricePerKg) + " Đ/KG\n" +
                   "• THÀNH TIỀN: " + fmtInt(st.totalAmount) + " Đ\n" +
                   "• Đặt cọc / Đã trả: " + fmtInt(st.deposit + st.paid) + " Đ\n" +
                   "👉 THANH TOÁN: " + fmtInt(st.remainingPay) + " Đ\n" +
                   "(" + window.readMoneyVietnamese(st.remainingPay) + ")";
        if (window.AndroidBridge && typeof window.AndroidBridge.shareText === "function") {
            window.AndroidBridge.shareText("Phiếu cân lúa - " + ticket.name, text);
        } else if (navigator.share) {
            navigator.share({ title: "Phiếu cân lúa " + ticket.name, text: text });
        } else {
            showCustomDialog('<div class="dialog-title">Chia sẻ Phiếu Cân</div><textarea class="form-input" style="height:210px;padding:8px;font-size:13.5px;" readonly>' + escapeHtml(text) + '</textarea><div class="dialog-actions"><button class="btn-save" onclick="App.closeDialog()">Đóng</button></div>');
        }
    }

    function printCurrentTicket() {
        var ticket = getTicketById(currentTicketId);
        if (!ticket) return;
        var st = calcTicketStats(ticket);
        var html = '<html><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;padding:16px;}table{width:100%;border-collapse:collapse;margin-top:12px;}th,td{border:1px solid #333;padding:6px;text-align:center;}</style></head><body>';
        html += '<h2 style="text-align:center;margin:0;">PHIẾU CÂN LÚA - ' + escapeHtml(ticket.name.toUpperCase()) + '</h2>';
        html += '<p style="text-align:center;margin:4px 0;">Ngày: ' + escapeHtml(formatDisplayDateTime(ticket.date, ticket.time)) + '</p>';
        html += '<table>';
        html += '<tr><td><b>Tổng KL</b></td><td><b>' + fmtKgWithComma(st.totalKg, 1) + ' KG</b></td><td><b>Tổng số bao</b></td><td><b>' + st.bagCount + ' SL</b></td></tr>';
        html += '<tr><td>Trừ bì</td><td>' + st.tareKg.toFixed(1) + ' KG</td><td>Khấu hao</td><td>' + st.deductionKg.toFixed(1) + ' KG</td></tr>';
        html += '<tr><td><b>KL còn lại</b></td><td><b>' + fmtKgWithComma(st.netKg, 1) + ' KG</b></td><td><b>Đơn giá</b></td><td><b>' + fmtInt(st.pricePerKg) + ' Đ/KG</b></td></tr>';
        html += '<tr><td colspan="2"><b>THÀNH TIỀN</b></td><td colspan="2"><b style="font-size:18px;">' + fmtInt(st.totalAmount) + ' Đ</b></td></tr>';
        html += '<tr><td colspan="2"><b>THANH TOÁN</b></td><td colspan="2"><b>' + fmtInt(st.remainingPay) + ' Đ</b></td></tr>';
        html += '</table></body></html>';

        if (window.AndroidBridge && typeof window.AndroidBridge.printReceipt === "function") {
            window.AndroidBridge.printReceipt("PhieuCanLua_" + ticket.name, html);
        } else {
            window.print();
        }
    }

    function printGroupSummary(grpId) {
        var grp = getGroupById(grpId);
        if (!grp) return;
        var st = calcGroupStats(grpId);
        var html = '<html><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;padding:16px;}table{width:100%;border-collapse:collapse;margin-top:12px;}th,td{border:1px solid #333;padding:8px;}</style></head><body>';
        html += '<h2>TỔNG HỢP NHÓM: ' + escapeHtml(grp.name) + '</h2>';
        html += '<p>Số phiếu: ' + st.ticketCount + ' | Tổng số bao: ' + st.totalBags + ' bao | Tổng KL: ' + fmtKgWithComma(st.totalKg, 1) + ' kg</p>';
        html += '<h3>Tổng tiền: ' + fmtInt(st.totalMoney) + ' đ</h3>';
        html += '</body></html>';
        if (window.AndroidBridge && typeof window.AndroidBridge.printReceipt === "function") {
            window.AndroidBridge.printReceipt("TongHop_" + grp.name, html);
        } else {
            showToast("Đã chuẩn bị lệnh in nhóm " + grp.name);
        }
    }

    function openSettingsModal() {
        var html = '<div class="dialog-title">Cài Đặt & Quản Lý Dữ Liệu</div>';
        html += '<p style="font-size:14px;color:#455A64;margin-bottom:12px;">Ứng dụng <b>Sổ Cân Lúa 2.0</b> - Phiên bản tối ưu hóa cho <b>Samsung Galaxy S24 FE</b>.</p>';
        html += '<div style="display:flex;flex-direction:column;gap:8px;">';
        html += '  <button class="btn-save" style="width:100%;background:#094679;" onclick="App.closeDialog();App.openSecuritySettingsModal()">🔐 Bảo mật APK & Đổi mật khẩu mở khóa</button>';
        html += '  <button class="btn-save" style="width:100%;background:#1D6F42;" onclick="App.closeDialog();App.openExportAllExcelModal()">📊 Xuất toàn bộ dữ liệu ra file Excel (.xlsx)</button>';
        html += '  <button class="btn-save" style="width:100%;" onclick="App.resetSampleData()">🔄 Khôi phục dữ liệu gốc theo hình mẫu</button>';
        html += '</div>';
        html += '<div class="dialog-actions"><button class="btn-cancel" onclick="App.closeDialog()">Đóng</button></div>';
        showCustomDialog(html);
    }

    function resetSampleData() {
        db = JSON.parse(JSON.stringify(window.DEFAULT_SOCANLUA_DB));
        saveDatabase();
        closeDialog();
        renderHomeScreen();
        showToast("Đã khôi phục dữ liệu mẫu chuẩn xác!");
    }

    function openOverallReport() {
        var totalTickets = db.tickets.length;
        var totalBags = 0;
        var totalKg = 0;
        var totalMoney = 0;
        db.tickets.forEach(function (t) {
            var st = calcTicketStats(t);
            totalBags += st.bagCount;
            totalKg += st.totalKg;
            totalMoney += st.totalAmount;
        });
        var html = '<div class="dialog-title">Thống Kê Toàn Bộ Sổ Cân Lúa</div>';
        html += '<div style="display:flex;flex-direction:column;gap:8px;font-size:15px;">';
        html += '  <div>• Tổng số nhóm: <b>' + db.groups.length + '</b></div>';
        html += '  <div>• Tổng số phiếu cân: <b>' + totalTickets + '</b></div>';
        html += '  <div>• Tổng số bao: <b style="color:#7B1FA2;">' + fmtInt(totalBags) + ' bao</b></div>';
        html += '  <div>• Tổng khối lượng: <b style="color:#7B1FA2;">' + fmtKgWithComma(totalKg, 1) + ' kg</b></div>';
        html += '  <div>• Tổng thành tiền: <b style="color:#E64A19;">' + fmtInt(totalMoney) + ' đ</b></div>';
        html += '</div>';
        html += '<div style="margin-top:10px;">';
        html += '  <button class="btn-save" style="width:100%;background:#2E7D32;" onclick="App.closeDialog();App.openSeasonManager(null, \'overview\')">🌾 Mở Sổ Quản Lý Mùa Vụ (Chi phí, Phân, Thuốc, Giống, Làm đất)</button>';
        html += '</div>';
        html += '<div class="dialog-actions">';
        html += '  <button class="btn-cancel" onclick="App.closeDialog()">Đóng</button>';
        html += '  <button class="btn-save" style="background:#1D6F42;" onclick="App.closeDialog();App.openExportAllExcelModal()">📊 Xuất Excel (.xlsx)</button>';
        html += '</div>';
        showCustomDialog(html);
    }

    function escapeHtml(str) {
        return String(str == null ? "" : str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    // Xử lý nút Back cứng của điện thoại Samsung Galaxy S24 FE
    window.handleAndroidBack = function () {
        var dlg = document.getElementById("dialogModal");
        if (dlg && dlg.classList.contains("show")) {
            closeDialog();
            return "HANDLED";
        }
        if (keypadOpen) {
            keypadOpen = false;
            renderKeypadModal();
            renderDetailScreen();
            return "HANDLED";
        }
        if (currentScreen === "detail") {
            renderHomeScreen();
            return "HANDLED";
        }
        return "EXIT";
    };

    // Xuất API toàn cục cho các sự kiện onclick
    window.App = {
        init: function () {
            loadDatabase();
            renderHomeScreen();
        },
        onHeaderBackHome: function () {
            if (db.viewMode === "list") {
                db.viewMode = "cards";
                saveDatabase();
                renderHomeScreen();
            } else {
                showToast("Đang ở màn hình chính Sổ Cân Lúa");
            }
        },
        toggleHomeViewMode: function () {
            haptic(15);
            db.viewMode = (db.viewMode === "cards") ? "list" : "cards";
            saveDatabase();
            renderHomeScreen();
            showToast(db.viewMode === "cards" ? "Chế độ: Thẻ tổng hợp nhóm" : "Chế độ: Danh sách theo ngày");
        },
        toggleSortOrder: function () {
            haptic(15);
            db.sortOrder = (db.sortOrder === "az") ? "default" : "az";
            saveDatabase();
            renderHomeScreen();
            showToast(db.sortOrder === "az" ? "Đã sắp xếp theo tên A-Z" : "Đã sắp xếp mặc định");
        },
        onSearchInput: function (val) {
            searchQuery = val;
            renderHomeScreen();
            var inp = document.getElementById("homeSearchInput");
            if (inp) {
                inp.focus();
                inp.setSelectionRange(inp.value.length, inp.value.length);
            }
        },
        toggleGroupCollapse: function (grpId) {
            var grp = getGroupById(grpId);
            if (!grp) return;
            grp.collapsed = !grp.collapsed;
            saveDatabase();
            renderHomeScreen();
        },
        openGroupTicketsModal: openGroupTicketsModal,
        openNewGroupModal: openNewGroupModal,
        saveNewGroup: saveNewGroup,
        openEditGroupModal: openEditGroupModal,
        saveEditGroup: saveEditGroup,
        deleteGroup: deleteGroup,
        confirmDeleteGroup: confirmDeleteGroup,
        callGroupPhone: callGroupPhone,
        openNewTicketModal: function (defaultGroupId) {
            if (window.App.openCreateScreen) {
                window.App.openCreateScreen(defaultGroupId);
            } else {
                openNewTicketModal(defaultGroupId);
            }
        },
        saveNewTicket: saveNewTicket,
        openQuickCreateChoice: function () {
            window._fabMenuOpen = !window._fabMenuOpen;
            renderHomeScreen();
        },
        toggleFabMenu: function (forceState) {
            haptic(15);
            window._fabMenuOpen = typeof forceState === "boolean" ? forceState : !window._fabMenuOpen;
            renderHomeScreen();
        },
        openTicketDetail: function (ticketId) {
            haptic(15);
            currentTicketId = ticketId;
            bagSearchQuery = "";
            summaryCollapsed = false;
            renderDetailScreen();
            window.scrollTo(0, 0);
        },
        backToHome: function () {
            keypadOpen = false;
            renderKeypadModal();
            renderHomeScreen();
        },
        openEditFieldModal: openEditFieldModal,
        saveFieldVal: saveFieldVal,
        openEditTicketMetaModal: openEditTicketMetaModal,
        saveTicketMeta: saveTicketMeta,
        deleteCurrentTicket: deleteCurrentTicket,
        speakMoneyAmount: speakMoneyAmount,
        applyGridConfig: function () {
            var ticket = getTicketById(currentTicketId);
            if (!ticket) return;
            var r = document.getElementById("selRows");
            var c = document.getElementById("selCols");
            var d = document.getElementById("selDec");
            if (r) ticket.rowsPerCol = Number(r.value) || 5;
            if (c) ticket.colsPerTable = Number(c.value) || 5;
            if (d) ticket.decimals = Number(d.value);
            saveDatabase();
            renderDetailScreen();
            showToast("Đã cập nhật hiển thị bảng cân!");
        },
        promptSearchBag: function () {
            var html = '<div class="dialog-title">Tìm Kiếm Mã Cân</div>';
            html += '<div class="form-group"><label>Nhập số cân cần tìm (VD: 64,6 hoặc 35,0):</label>';
            html += '<input id="inpBagSearch" type="text" class="form-input" value="' + escapeHtml(bagSearchQuery) + '" placeholder="VD: 64,6" /></div>';
            html += '<div class="dialog-actions">';
            html += '<button class="btn-cancel" onclick="App.clearBagSearch()">Xóa lọc</button>';
            html += '<button class="btn-save" onclick="App.doBagSearch()">Tìm</button>';
            html += '</div>';
            showCustomDialog(html);
        },
        doBagSearch: function () {
            var inp = document.getElementById("inpBagSearch");
            bagSearchQuery = inp ? inp.value.trim().replace(".", ",") : "";
            closeDialog();
            renderDetailScreen();
        },
        clearBagSearch: function () {
            bagSearchQuery = "";
            closeDialog();
            renderDetailScreen();
        },
        setSummaryCollapsed: function (val) {
            summaryCollapsed = !!val;
            renderDetailScreen();
        },
        scrollToTop: function () {
            window.scrollTo({ top: 0, behavior: "smooth" });
        },
        scrollToBottom: function () {
            window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
        },
        openKeypadForBag: openKeypadForBag,
        openKeypadAtEnd: openKeypadAtEnd,
        closeKeypad: function () {
            keypadOpen = false;
            renderKeypadModal();
            renderDetailScreen();
        },
        onKeyPress: onKeyPress,
        commitKeypadValue: commitKeypadValue,
        deleteBagAt: deleteBagAt,
        stepBag: function (delta) {
            var ticket = getTicketById(currentTicketId);
            if (!ticket) return;
            var next = editingBagIndex + delta;
            if (next < 0) next = 0;
            if (next > ticket.bags.length) next = ticket.bags.length;
            editingBagIndex = next;
            keypadBuffer = "";
            renderKeypadModal();
            renderDetailScreen();
        },
        toggleAutoDecimal: function (checked) {
            autoDecimalMode = !!checked;
        },
        shareTicket: shareTicket,
        printCurrentTicket: printCurrentTicket,
        printGroupSummary: printGroupSummary,
        openSettingsModal: openSettingsModal,
        resetSampleData: resetSampleData,
        openOverallReport: openOverallReport,
        showQrOverview: function () {
            showToast("Mã QR đồng bộ Sổ Cân Lúa 2.0");
        },
        showTicketQrModal: function () {
            var ticket = getTicketById(currentTicketId);
            if (!ticket) return;
            var st = calcTicketStats(ticket);
            var html = '<div class="dialog-title">Mã Phiếu: ' + escapeHtml(ticket.name.toUpperCase()) + '</div>';
            html += '<div style="text-align:center;padding:12px;">';
            html += '  <div style="display:inline-block;padding:16px;border:2px solid #094679;border-radius:12px;background:#F4F7FA;">';
            html += '    <svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="#094679" stroke-width="1.6"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="5" y="5" width="3" height="3" fill="#094679"/><rect x="16" y="5" width="3" height="3" fill="#094679"/><rect x="5" y="16" width="3" height="3" fill="#094679"/><path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2"/></svg>';
            html += '  </div>';
            html += '  <div style="margin-top:10px;font-weight:700;color:#E64A19;font-size:18px;">' + fmtInt(st.totalAmount) + ' Đ</div>';
            html += '  <div style="font-size:13px;color:#546E7A;">' + st.bagCount + ' bao • ' + fmtKgWithComma(st.totalKg, 1) + ' KG</div>';
            html += '</div>';
            html += '<div class="dialog-actions"><button class="btn-save" onclick="App.closeDialog()">Đóng</button></div>';
            showCustomDialog(html);
        },
        closeDialog: closeDialog
    };

    window._AppCore = {
        getDb: function () { return db; },
        saveDb: saveDatabase,
        getScreen: function () { return currentScreen; },
        setScreen: function (s) { currentScreen = s; },
        getCurrentTicketId: function () { return currentTicketId; },
        setCurrentTicketId: function (id) { currentTicketId = id; },
        getTicketById: getTicketById,
        getGroupById: getGroupById,
        calcTicketStats: calcTicketStats,
        calcGroupStats: calcGroupStats,
        formatDisplayDateTime: formatDisplayDateTime,
        renderHomeScreen: renderHomeScreen,
        renderDetailScreen: renderDetailScreen,
        showCustomDialog: showCustomDialog,
        closeDialog: closeDialog,
        showToast: showToast,
        haptic: haptic,
        fmtInt: fmtInt,
        fmtKgWithComma: fmtKgWithComma,
        escapeHtml: escapeHtml
    };

    document.addEventListener("DOMContentLoaded", function () {
        window.App.init();
    });
})();
