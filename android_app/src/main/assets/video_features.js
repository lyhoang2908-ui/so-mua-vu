// Các tính năng bổ sung chuẩn xác 100% theo Video quay màn hình Sổ Cân Lúa 2.0
(function () {
    // Cấu hình mặc định cho Thêm mới / Thêm nhanh
    var createFormState = {
        name: "",
        pricePerKg: 6100,
        groupId: "grp_default",
        inputDigits: 2, // 2, 3, 4, 5, 6 ("2 số".."6 số")
        decimalMode: 0, // 0: không có, 1: 1 [000->00.0], 2: 2 [000->0.00], 3: 3 [000->.000]
        rowsPerCol: 5,
        colsPerTable: 5,
        tareBags: 0,
        tareKgPerUnit: 1,
        checkOdd: false,
        showMoreOptions: false,
        productType: "Lúa",
        note: "",
        highlightedField: "" // "group" | "digits" | "decimals"
    };

    // Cấu hình âm thanh khi nhập mã cân
    var soundConfig = {
        mode: "voice", // "off" | "beep" | "voice"
        gender: "male", // "female" | "male"
        speed: 55 // 10..100
    };

    // Trạng thái trên màn hình Nhập Mã Cân
    var weighingMenuOpen = null; // null | "digits" | "more"
    var activeWeighingCell = 0;
    var undoStack = [];
    var resetTargetNum = 58;

    function loadSavedSettings() {
        try {
            var rawCfg = localStorage.getItem("SOCANLUA_QUICK_CFG");
            if (rawCfg) {
                var parsed = JSON.parse(rawCfg);
                if (parsed && typeof parsed === "object") {
                    createFormState.pricePerKg = Number(parsed.pricePerKg) || 6100;
                    createFormState.groupId = parsed.groupId || "grp_default";
                    createFormState.inputDigits = Number(parsed.inputDigits) || 2;
                    createFormState.decimalMode = Number(parsed.decimalMode) || 0;
                    createFormState.rowsPerCol = Number(parsed.rowsPerCol) || 5;
                    createFormState.colsPerTable = Number(parsed.colsPerTable) || 5;
                    createFormState.tareBags = Number(parsed.tareBags) || 0;
                    createFormState.tareKgPerUnit = Number(parsed.tareKgPerUnit) || 1;
                    createFormState.checkOdd = !!parsed.checkOdd;
                }
            }
            var rawSnd = localStorage.getItem("SOCANLUA_SOUND_CFG");
            if (rawSnd) {
                var ps = JSON.parse(rawSnd);
                if (ps && typeof ps === "object") {
                    soundConfig.mode = ps.mode || "voice";
                    soundConfig.gender = ps.gender || "male";
                    soundConfig.speed = typeof ps.speed === "number" ? ps.speed : 55;
                }
            }
        } catch (e) {}
    }

    function saveQuickSettings() {
        try {
            localStorage.setItem("SOCANLUA_QUICK_CFG", JSON.stringify({
                pricePerKg: createFormState.pricePerKg,
                groupId: createFormState.groupId,
                inputDigits: createFormState.inputDigits,
                decimalMode: createFormState.decimalMode,
                rowsPerCol: createFormState.rowsPerCol,
                colsPerTable: createFormState.colsPerTable,
                tareBags: createFormState.tareBags,
                tareKgPerUnit: createFormState.tareKgPerUnit,
                checkOdd: createFormState.checkOdd
            }));
        } catch (e) {}
    }

    function saveSoundSettings() {
        try {
            localStorage.setItem("SOCANLUA_SOUND_CFG", JSON.stringify(soundConfig));
        } catch (e) {}
    }

    // Tự động sinh tên dữ liệu chuẩn theo video: CL.YYYYMMDD.01
    function generateAutoTicketCode() {
        var db = window._AppCore.getDb();
        var now = new Date();
        var yyyy = now.getFullYear();
        var mm = String(now.getMonth() + 1).padStart(2, "0");
        var dd = String(now.getDate()).padStart(2, "0");
        var prefix = "CL." + yyyy + mm + dd + ".";
        var maxSeq = 0;
        if (db && Array.isArray(db.tickets)) {
            db.tickets.forEach(function (t) {
                if (t.name && t.name.indexOf(prefix) === 0) {
                    var tail = parseInt(t.name.slice(prefix.length), 10);
                    if (!isNaN(tail) && tail > maxSeq) maxSeq = tail;
                }
            });
        }
        var nextSeq = String(maxSeq + 1).padStart(2, "0");
        return prefix + nextSeq;
    }

    function decimalModeLabel(mode) {
        if (mode === 1) return "1 [000->00.0]";
        if (mode === 2) return "2 [000->0.00]";
        if (mode === 3) return "3 [000->.000]";
        return "không có";
    }

    // Phát âm báo (Tắt / Beep / Đọc số tiếng Việt)
    function playWeighingAudio(textOrNumber) {
        if (soundConfig.mode === "off") return;
        if (soundConfig.mode === "beep") {
            try {
                if (window.AndroidBridge && typeof window.AndroidBridge.playBeep === "function") {
                    window.AndroidBridge.playBeep();
                    return;
                }
                var AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (AudioCtx) {
                    var ctx = new AudioCtx();
                    var osc = ctx.createOscillator();
                    var gain = ctx.createGain();
                    osc.type = "sine";
                    osc.frequency.value = 1040;
                    gain.gain.value = 0.18;
                    osc.connect(gain);
                    gain.connect(ctx.destination);
                    osc.start();
                    setTimeout(function () {
                        osc.stop();
                        ctx.close();
                    }, 95);
                }
            } catch (e) {}
            return;
        }

        // Chế độ Đọc số
        var spoken = String(textOrNumber).replace(".", " phẩy ").replace(",", " phẩy ");
        var rate = 0.6 + (soundConfig.speed / 100) * 1.1; // 0.6 .. 1.7
        var pitch = soundConfig.gender === "male" ? 0.82 : 1.12;
        try {
            if (window.AndroidBridge && typeof window.AndroidBridge.speakWithSettings === "function") {
                window.AndroidBridge.speakWithSettings(spoken, rate, pitch);
            } else if (window.AndroidBridge && typeof window.AndroidBridge.speakVietnamese === "function") {
                window.AndroidBridge.speakVietnamese(spoken);
            } else if ("speechSynthesis" in window) {
                var u = new SpeechSynthesisUtterance(spoken);
                u.lang = "vi-VN";
                u.rate = rate;
                u.pitch = pitch;
                window.speechSynthesis.cancel();
                window.speechSynthesis.speak(u);
            }
        } catch (e) {}
    }

    // Hiển thị hiệu ứng "Đang tải dữ liệu..." giống hệt trong Video (t=36.7s & t=68.6s)
    function showLoadingTransition(callback, delayMs) {
        var core = window._AppCore;
        var html = '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px 10px;">';
        html += '  <div style="font-size:13.5px;color:#78909C;margin-bottom:14px;">Đang tải dữ liệu...</div>';
        html += '  <div style="width:28px;height:28px;border:3px solid #E3F2FD;border-top-color:#1D8AE2;border-radius:50%;animation:spinLoader 0.65s linear infinite;"></div>';
        html += '  <style>@keyframes spinLoader { to { transform: rotate(360deg); } }</style>';
        html += '</div>';
        core.showCustomDialog(html);
        setTimeout(function () {
            core.closeDialog();
            if (typeof callback === "function") callback();
        }, delayMs || 320);
    }

    // ==================== 1. MÀN HÌNH "THÊM MỚI" CHI TIẾT (SHEET 01 - 14) ====================
    function openCreateScreen(defaultGroupId) {
        var core = window._AppCore;
        core.haptic(15);
        window._fabMenuOpen = false;
        loadSavedSettings();

        var db = core.getDb();
        if (defaultGroupId) {
            createFormState.groupId = defaultGroupId;
        } else if (!core.getGroupById(createFormState.groupId) && db.groups[0]) {
            createFormState.groupId = db.groups[0].id;
        }

        createFormState.name = generateAutoTicketCode();
        createFormState.highlightedField = "";
        renderCreateScreen();
        window.scrollTo(0, 0);
    }

    function renderCreateScreen() {
        var core = window._AppCore;
        core.setScreen("create");
        var grp = core.getGroupById(createFormState.groupId);
        var grpName = grp ? grp.name : "Nhóm mặc định";
        if (grpName.toUpperCase() === "NHÓM MẶC ĐỊNH") grpName = "Nhóm mặc định";

        var appRoot = document.getElementById("appRoot");
        var html = "";

        // Header Thêm mới
        html += '<header class="app-header">';
        html += '  <div class="header-left">';
        html += '    <button class="header-btn" onclick="App.backToHome()">';
        html += '      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>';
        html += '    </button>';
        html += '    <div class="header-title">Thêm mới</div>';
        html += '  </div>';
        html += '</header>';

        html += '<div class="create-screen-wrap">';
        html += '  <div class="pink-notice-banner">* Các thông tin khai báo sẽ được lưu để sử dụng cho chế độ <b>THÊM NHANH.</b></div>';
        html += '  <div class="create-form-list">';

        // 1. Tên dữ liệu
        html += '    <div class="create-row">';
        html += '      <div class="create-row-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#094679" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>';
        html += '      <div class="create-row-body">';
        html += '        <div class="create-field-label">Tên dữ liệu</div>';
        html += '        <input id="inpCreateName" type="text" class="create-input-line" value="' + core.escapeHtml(createFormState.name) + '" oninput="App.onCreateFieldInput(\'name\', this.value)" onfocus="this.select()" />';
        html += '        <div class="create-sub-hint">Tên người, mùa vụ, hàng hóa...</div>';
        html += '      </div>';
        html += '    </div>';

        // 2. Giá thu mua (đồng)
        html += '    <div class="create-row">';
        html += '      <div class="create-row-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#094679" stroke-width="2"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg></div>';
        html += '      <div class="create-row-body">';
        html += '        <div class="create-field-label">Giá thu mua (đồng)</div>';
        html += '        <input id="inpCreatePrice" type="number" inputmode="numeric" class="create-input-line" value="' + createFormState.pricePerKg + '" oninput="App.onCreateFieldInput(\'price\', this.value)" onfocus="this.select()" />';
        html += '      </div>';
        html += '    </div>';

        // 3. Thuộc nhóm
        html += '    <div class="create-row">';
        html += '      <div class="create-row-icon"><svg width="24" height="24" viewBox="0 0 24 24" fill="#094679"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg></div>';
        html += '      <div class="create-row-body">';
        html += '        <div class="create-field-label">Thuộc nhóm</div>';
        html += '        <div class="create-select-box' + (createFormState.highlightedField === "group" ? " active-orange" : "") + '" onclick="App.openGroupRadioModal()">';
        html += '          <span>' + core.escapeHtml(grpName) + '</span>';
        html += '          <span style="color:#EF8C1A;font-size:12px;">&#9662;</span>';
        html += '        </div>';
        html += '      </div>';
        html += '    </div>';

        // 4. Cách nhập & Số thập phân
        html += '    <div class="create-row">';
        html += '      <div class="create-row-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#094679" stroke-width="2"><line x1="4" y1="6" x2="14" y2="6"/><line x1="4" y1="10" x2="14" y2="10"/><path d="M4 15h12a3 3 0 0 1 0 6H9"/><polyline points="12 18 9 21 12 24"/></svg></div>';
        html += '      <div class="create-row-body create-two-cols">';
        html += '        <div>';
        html += '          <div class="create-field-label"><span>Cách nhập</span><span class="q-badge-dark" onclick="App.showCreateHelp(\'digits\')">?</span></div>';
        html += '          <div class="create-select-box' + (createFormState.highlightedField === "digits" ? " active-orange" : "") + '" onclick="App.openDigitsRadioModal()">';
        html += '            <span>' + createFormState.inputDigits + ' số</span>';
        html += '            <span style="color:#EF8C1A;font-size:12px;">&#9662;</span>';
        html += '          </div>';
        html += '        </div>';
        html += '        <div>';
        html += '          <div class="create-field-label"><span>Số thập phân</span><span class="q-badge-dark" onclick="App.showCreateHelp(\'decimals\')">?</span></div>';
        html += '          <div class="create-select-box' + (createFormState.highlightedField === "decimals" ? " active-orange" : "") + '" onclick="App.openDecimalsRadioModal()">';
        html += '            <span>' + core.escapeHtml(decimalModeLabel(createFormState.decimalMode)) + '</span>';
        html += '            <span style="color:#EF8C1A;font-size:12px;">&#9662;</span>';
        html += '          </div>';
        html += '        </div>';
        html += '      </div>';
        html += '    </div>';

        // 5. Số hàng nhập liệu & Số cột nhập liệu
        html += '    <div class="create-row">';
        html += '      <div class="create-row-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#094679" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg></div>';
        html += '      <div class="create-row-body create-two-cols">';
        html += '        <div>';
        html += '          <div class="create-field-label"><span>Số hàng nhập liệu</span><span class="q-badge-dark" onclick="App.showCreateHelp(\'rows\')">?</span></div>';
        html += '          <input type="number" inputmode="numeric" class="create-input-line" value="' + createFormState.rowsPerCol + '" oninput="App.onCreateFieldInput(\'rows\', this.value)" />';
        html += '        </div>';
        html += '        <div>';
        html += '          <div class="create-field-label"><span>Số cột nhập liệu</span><span class="q-badge-dark" onclick="App.showCreateHelp(\'cols\')">?</span></div>';
        html += '          <input type="number" inputmode="numeric" class="create-input-line" value="' + createFormState.colsPerTable + '" oninput="App.onCreateFieldInput(\'cols\', this.value)" />';
        html += '        </div>';
        html += '      </div>';
        html += '    </div>';

        // 6. Số bao bì ⇄ Số kí
        html += '    <div class="create-row">';
        html += '      <div class="create-row-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#094679" stroke-width="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg></div>';
        html += '      <div class="create-row-body create-bag-cols">';
        html += '        <div>';
        html += '          <div class="create-field-label"><span>Số bao bì</span><span class="q-badge-dark" onclick="App.showCreateHelp(\'tare\')">?</span></div>';
        html += '          <input type="number" inputmode="numeric" class="create-input-line" value="' + createFormState.tareBags + '" oninput="App.onCreateFieldInput(\'tareBags\', this.value)" />';
        html += '        </div>';
        html += '        <div class="swap-orange-icon">&#8644;</div>';
        html += '        <div>';
        html += '          <div class="create-field-label"><span>Số kí</span><span class="q-badge-dark" onclick="App.showCreateHelp(\'tare\')">?</span></div>';
        html += '          <input type="number" inputmode="decimal" class="create-input-line" value="' + createFormState.tareKgPerUnit + '" oninput="App.onCreateFieldInput(\'tareKg\', this.value)" />';
        html += '        </div>';
        html += '      </div>';
        html += '    </div>';

        // 7. Checkbox Kiểm tra số lẻ trong phép tính
        html += '    <label class="create-checkbox-row">';
        html += '      <input type="checkbox" ' + (createFormState.checkOdd ? 'checked' : '') + ' onchange="App.onCreateFieldInput(\'checkOdd\', this.checked)" />';
        html += '      <span>Kiểm tra số lẻ trong phép tính</span>';
        html += '    </label>';

        // 8. Xem thêm tùy chọn >>
        html += '    <div class="more-options-link" onclick="App.toggleCreateMoreOptions()">' + (createFormState.showMoreOptions ? 'Thu gọn tùy chọn <<' : 'Xem thêm tùy chọn >>') + '</div>';

        if (createFormState.showMoreOptions) {
            html += '    <div class="create-row">';
            html += '      <div class="create-row-icon">🌾</div>';
            html += '      <div class="create-row-body create-two-cols">';
            html += '        <div><div class="create-field-label">Loại hàng hóa</div><input type="text" class="create-input-line" value="' + core.escapeHtml(createFormState.productType) + '" oninput="App.onCreateFieldInput(\'productType\', this.value)" /></div>';
            html += '        <div><div class="create-field-label">Ghi chú</div><input type="text" class="create-input-line" value="' + core.escapeHtml(createFormState.note) + '" placeholder="Nhập ghi chú..." oninput="App.onCreateFieldInput(\'note\', this.value)" /></div>';
            html += '      </div>';
            html += '    </div>';
        }

        // 9. Nút + TẠO MỚI
        html += '    <button class="btn-tao-moi-primary" onclick="App.submitCreateTicket()">';
        html += '      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>';
        html += '      <span>TẠO MỚI</span>';
        html += '    </button>';

        // 10. Thêm từ tệp đã lưu
        html += '    <button class="saved-file-link" onclick="App.onFabImportFile()">';
        html += '      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><polyline points="9 15 12 12 15 15"/></svg>';
        html += '      <span>Thêm từ tệp đã lưu</span>';
        html += '    </button>';

        html += '  </div>';
        html += '</div>';

        appRoot.innerHTML = html;
    }

    // Các hộp thoại Radio trên màn hình Thêm mới (giống hệt Sheet 02 - 13)
    function openGroupRadioModal() {
        var core = window._AppCore;
        var db = core.getDb();
        var html = '<div class="radio-modal-list">';
        db.groups.forEach(function (g) {
            var dispName = g.name.toUpperCase() === "NHÓM MẶC ĐỊNH" ? "Nhóm mặc định" : g.name;
            var sel = g.id === createFormState.groupId;
            html += '<div class="radio-modal-item" onclick="App.selectCreateGroup(\'' + g.id + '\')">';
            html += '  <span>' + core.escapeHtml(dispName) + '</span>';
            html += '  <span class="radio-circle' + (sel ? ' selected' : '') + '"></span>';
            html += '</div>';
        });
        html += '<div class="radio-modal-item" onclick="App.promptNewGroupInCreate()">';
        html += '  <span>Thêm mới...</span>';
        html += '  <span class="radio-circle"></span>';
        html += '</div>';
        html += '</div>';
        core.showCustomDialog(html);
    }

    function openDigitsRadioModal() {
        var core = window._AppCore;
        var html = '<div class="radio-modal-list">';
        [2, 3, 4, 5, 6].forEach(function (n) {
            var sel = createFormState.inputDigits === n;
            html += '<div class="radio-modal-item" onclick="App.selectCreateDigits(' + n + ')">';
            html += '  <span>' + n + ' số</span>';
            html += '  <span class="radio-circle' + (sel ? ' selected' : '') + '"></span>';
            html += '</div>';
        });
        html += '</div>';
        core.showCustomDialog(html);
    }

    function openDecimalsRadioModal() {
        var core = window._AppCore;
        var opts = [
            { val: 0, label: "không có" },
            { val: 1, label: "1 [000->00.0]" },
            { val: 2, label: "2 [000->0.00]" },
            { val: 3, label: "3 [000->.000]" }
        ];
        var html = '<div class="radio-modal-list">';
        opts.forEach(function (o) {
            var sel = createFormState.decimalMode === o.val;
            html += '<div class="radio-modal-item" onclick="App.selectCreateDecimals(' + o.val + ')">';
            html += '  <span>' + core.escapeHtml(o.label) + '</span>';
            html += '  <span class="radio-circle' + (sel ? ' selected' : '') + '"></span>';
            html += '</div>';
        });
        html += '</div>';
        core.showCustomDialog(html);
    }

    function createTicketFromStateAndOpenWeighing() {
        var core = window._AppCore;
        var db = core.getDb();
        saveQuickSettings();

        var now = new Date();
        var yyyy = now.getFullYear();
        var mm = String(now.getMonth() + 1).padStart(2, "0");
        var dd = String(now.getDate()).padStart(2, "0");
        var hh = String(now.getHours()).padStart(2, "0");
        var min = String(now.getMinutes()).padStart(2, "0");

        var tkName = (createFormState.name || "").trim() || generateAutoTicketCode();
        var newId = "tk_" + Date.now();
        var tareRate = createFormState.tareBags > 0 && createFormState.tareKgPerUnit > 0
            ? (createFormState.tareBags / createFormState.tareKgPerUnit)
            : 0;

        var newTicket = {
            id: newId,
            groupId: createFormState.groupId || (db.groups[0] ? db.groups[0].id : "grp_default"),
            name: tkName,
            productType: createFormState.productType || "Lúa",
            date: yyyy + "-" + mm + "-" + dd,
            time: hh + ":" + min,
            tareKg: 0.0,
            tareMode: tareRate > 0 ? "rate" : "direct",
            tareRate: tareRate,
            deductionKg: 0.0,
            pricePerKg: Number(createFormState.pricePerKg) || 0,
            deposit: 0,
            paid: 0,
            area: 0,
            areaUnit: "ĐVT",
            note: createFormState.note || "",
            rowsPerCol: Math.max(1, Number(createFormState.rowsPerCol) || 5),
            colsPerTable: Math.max(1, Number(createFormState.colsPerTable) || 5),
            decimals: createFormState.decimalMode > 0 ? createFormState.decimalMode : 0,
            inputDigits: Number(createFormState.inputDigits) || 2,
            decimalMode: Number(createFormState.decimalMode) || 0,
            checkOdd: !!createFormState.checkOdd,
            bags: []
        };

        db.tickets.unshift(newTicket);
        core.saveDb();
        core.setCurrentTicketId(newId);

        showLoadingTransition(function () {
            openWeighingScreen(0);
        }, 320);
    }

    // ==================== 2. MÀN HÌNH NHẬP MÃ CÂN TRỰC TIẾP (SHEET 14 - 34) ====================
    function openWeighingScreen(focusBagIdx) {
        var core = window._AppCore;
        var ticket = core.getTicketById(core.getCurrentTicketId());
        if (!ticket) return;
        loadSavedSettings();

        if (!ticket.inputDigits) ticket.inputDigits = createFormState.inputDigits || 2;
        if (typeof ticket.decimalMode !== "number") {
            // Nếu phiếu cũ có số lẻ (VD 64.6) thì mặc định decimalMode = 1,inputDigits = 3
            var hasDec = (ticket.bags || []).some(function (b) { return Math.round(b * 10) % 10 !== 0; });
            ticket.decimalMode = hasDec ? 1 : 0;
            if (hasDec && ticket.inputDigits < 3) ticket.inputDigits = 3;
        }
        weighingMenuOpen = null;
        activeWeighingCell = typeof focusBagIdx === "number" ? focusBagIdx : (ticket.bags ? ticket.bags.length : 0);
        renderWeighingScreen(true);
    }

    function formatWeighingVal(val, decMode) {
        var n = Number(val);
        if (!n || isNaN(n)) return "";
        if (decMode > 0) return n.toFixed(decMode);
        return String(Math.round(n * 100) / 100);
    }

    function formatSumVal(val, decMode) {
        var n = Number(val) || 0;
        if (n === 0) return "0";
        if (decMode > 0 && Math.round(n * 10) % 10 !== 0) {
            return n.toFixed(decMode);
        }
        return String(Math.round(n * 100) / 100);
    }

    function renderWeighingScreen(shouldFocus) {
        var core = window._AppCore;
        var ticket = core.getTicketById(core.getCurrentTicketId());
        if (!ticket) {
            core.renderHomeScreen();
            return;
        }
        core.setScreen("weighing");

        var rowsPerCol = Number(ticket.rowsPerCol) || 5;
        var colsPerTable = Number(ticket.colsPerTable) || 5;
        var bagsPerTable = rowsPerCol * colsPerTable;
        var inputDigits = Number(ticket.inputDigits) || 2;
        var decMode = Number(ticket.decimalMode) || 0;
        var bags = ticket.bags || [];

        // Luôn hiển thị đủ số bảng cho các bao hiện có, và thêm 1 bảng mới khi bảng cuối đã đầy
        var totalTables = Math.max(1, Math.floor(bags.length / bagsPerTable) + 1);

        var appRoot = document.getElementById("appRoot");
        var html = "";

        // Header Nhập Mã Cân: [ 🧮 TÍNH TIỀN ]          (↷)  [2]  (⋮)
        html += '<header class="app-header">';
        html += '  <div class="header-left">';
        html += '    <button class="btn-tinh-tien-pill" onclick="App.finishWeighingToDetail()">';
        html += '      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="7" y1="8" x2="11" y2="8"/><line x1="7" y1="14" x2="11" y2="18"/><line x1="11" y1="14" x2="7" y2="18"/><line x1="14" y1="14" x2="18" y2="14"/><line x1="14" y1="17" x2="18" y2="17"/></svg>';
        html += '      <span>TÍNH TIỀN</span>';
        html += '    </button>';
        html += '  </div>';
        html += '  <div class="header-right" style="gap:10px;">';
        html += '    <button class="header-btn" onclick="App.undoLastWeighingCell()" title="Hoàn tác">';
        html += '      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><polyline points="12 8 16 12 12 16"/><path d="M8 12h8"/></svg>';
        html += '    </button>';
        html += '    <button class="header-btn" onclick="App.toggleWeighingMenu(\'digits\')" title="Chọn số chữ số nhập">';
        html += '      <span class="digit-mode-badge">' + inputDigits + '</span>';
        html += '    </button>';
        html += '    <button class="header-btn" onclick="App.toggleWeighingMenu(\'more\')" title="Tùy chọn">';
        html += '      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';
        html += '    </button>';
        html += '  </div>';
        html += '</header>';

        // Menu thả xuống chọn Nhập [2..6] số (Sheet 26)
        if (weighingMenuOpen === "digits") {
            html += '<div class="fab-menu-backdrop" style="background:transparent;" onclick="App.toggleWeighingMenu(null)"></div>';
            html += '<div class="header-dropdown-menu" style="right:42px;">';
            [2, 3, 4, 5, 6].forEach(function (d) {
                var act = inputDigits === d ? " active-mode" : "";
                html += '<button class="header-dropdown-item' + act + '" onclick="App.setWeighingInputDigits(' + d + ')">';
                html += '  <span>Nhập</span>';
                html += '  <span style="display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border:1.8px solid #263238;border-radius:3px;font-weight:700;font-size:12px;">' + d + '</span>';
                html += '  <span>số</span>';
                html += '</button>';
            });
            html += '</div>';
        }

        // Menu thả xuống 3 chấm (⋮): Cài đặt âm thanh | Kiểm tra số lẻ | Xóa nhập lại | Hướng dẫn nhập (Sheet 17)
        if (weighingMenuOpen === "more") {
            html += '<div class="fab-menu-backdrop" style="background:transparent;" onclick="App.toggleWeighingMenu(null)"></div>';
            html += '<div class="header-dropdown-menu">';
            html += '  <button class="header-dropdown-item" onclick="App.openSoundSettingsModal()">';
            html += '    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#263238" stroke-width="2"><circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/><path d="M18 8a3 3 0 0 1 0 5M20.5 6a6 6 0 0 1 0 9"/></svg>';
            html += '    <span>Cài đặt âm thanh</span>';
            html += '  </button>';
            html += '  <button class="header-dropdown-item" onclick="App.toggleWeighingCheckOdd()">';
            html += '    <span style="width:18px;height:18px;border:2px solid #263238;border-radius:3px;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;">' + (ticket.checkOdd ? '✓' : '') + '</span>';
            html += '    <span>Kiểm tra số lẻ</span>';
            html += '  </button>';
            html += '  <button class="header-dropdown-item" onclick="App.openResetWeighingModal()">';
            html += '    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#263238" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';
            html += '    <span>Xóa nhập lại</span>';
            html += '  </button>';
            html += '  <button class="header-dropdown-item" onclick="App.openWeighingGuideModal()">';
            html += '    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#263238" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
            html += '    <span>Hướng dẫn nhập</span>';
            html += '  </button>';
            html += '  <button class="header-dropdown-item" onclick="App.openExportTicketExcelModal()">';
            html += '    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1D6F42" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 13l6 6M15 13l-6 6"/></svg>';
            html += '    <span style="color:#1D6F42;font-weight:700;">Xuất ra file Excel</span>';
            html += '  </button>';
            html += '</div>';
        }

        // Pink Notice Banner
        html += '<div class="pink-notice-banner">*<b>Lưu ý:</b> Sau khi nhập xong, nhấn vào <b>TÍNH TIỀN</b> để hoàn thành! Nhấn vào <b>&#65085;</b> để cập nhật các thông tin cài đặt.</div>';

        html += '<main class="weighing-main-area">';

        var grandTotalWeight = 0;
        var grandTotalBags = 0;

        for (var tIdx = 0; tIdx < totalTables; tIdx++) {
            var startIdx = tIdx * bagsPerTable;
            var colSums = [];
            var tableSum = 0;
            var tableBagCount = 0;

            for (var c = 0; c < colsPerTable; c++) {
                var cSum = 0;
                for (var r = 0; r < rowsPerCol; r++) {
                    var bIdx = startIdx + c * rowsPerCol + r;
                    var v = Number(bags[bIdx]) || 0;
                    if (v > 0) {
                        cSum += v;
                        tableSum += v;
                        tableBagCount++;
                        grandTotalWeight += v;
                        grandTotalBags++;
                    }
                }
                colSums.push(cSum);
            }

            html += '<section class="weighing-grid-card">';
            html += '  <table class="bag-grid-table">';
            html += '    <thead><tr>';
            for (var c = 0; c < colsPerTable; c++) {
                var badgeNum = startIdx + (c + 1) * rowsPerCol;
                html += '<th><span class="col-badge">' + badgeNum + '</span></th>';
            }
            html += '    </tr></thead>';
            html += '    <tbody>';
            for (var r = 0; r < rowsPerCol; r++) {
                html += '<tr>';
                for (var c = 0; c < colsPerTable; c++) {
                    var bIdx = startIdx + c * rowsPerCol + r;
                    var cellVal = formatWeighingVal(bags[bIdx], decMode);
                    html += '<td class="bag-cell" style="padding:0;">';
                    html += '  <input id="wcell_' + bIdx + '" type="text" inputmode="decimal" autocomplete="off" class="weighing-cell-input" value="' + core.escapeHtml(cellVal) + '" onfocus="App.onWeighingCellFocus(' + bIdx + ')" oninput="App.onWeighingCellInput(' + bIdx + ', this)" onkeydown="App.onWeighingCellKeyDown(event, ' + bIdx + ')" />';
                    html += '</td>';
                }
                html += '</tr>';
            }
            // Dòng tổng cột
            html += '      <tr class="col-sum-row">';
            for (var c = 0; c < colsPerTable; c++) {
                html += '<td id="wcolsum_' + tIdx + '_' + c + '">' + formatSumVal(colSums[c], decMode) + '</td>';
            }
            html += '      </tr>';
            html += '    </tbody>';
            html += '  </table>';

            // Chân thẻ bảng cân: ︽ bên trái | Tổng bảng màu tím ở giữa | Số bao nền đỏ bên phải
            html += '  <div class="weighing-card-footer">';
            html += '    <button class="orange-icon-btn" onclick="App.openQuickWeighingSettingsModal()"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#F57C00" stroke-width="2.4"><polyline points="17 11 12 6 7 11"/><polyline points="17 17 12 12 7 17"/></svg></button>';
            html += '    <span id="wtablesum_' + tIdx + '" class="weighing-table-sum">' + formatSumVal(tableSum, decMode) + '</span>';
            html += '    <span id="wtablecnt_' + tIdx + '" class="weighing-bag-count-badge">' + tableBagCount + '</span>';
            html += '  </div>';
            html += '</section>';
        }

        html += '</main>';

        // Thanh trạng thái dưới đáy: 🌾 0   |   (︽)   |   Cập nhật giá ($) / 0 ($)
        var rightPriceText = grandTotalBags > 0 ? "0" : "Cập nhật giá";
        html += '<div class="weighing-bottom-bar">';
        html += '  <div class="weighing-bottom-left" onclick="App.finishWeighingToDetail()">';
        html += '    <span>🌾</span>';
        html += '    <span id="wbottomLeftVal">0</span>';
        html += '  </div>';
        html += '  <button class="weighing-bottom-center-btn" onclick="App.openQuickWeighingSettingsModal()" title="Cập nhật thông tin cài đặt">';
        html += '    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#094679" stroke-width="2.4"><polyline points="17 11 12 6 7 11"/><polyline points="17 17 12 12 7 17"/></svg>';
        html += '  </button>';
        html += '  <div class="weighing-bottom-right" onclick="App.openQuickWeighingSettingsModal()">';
        html += '    <span id="wbottomRightText">' + rightPriceText + '</span>';
        html += '    <span style="display:inline-flex;align-items:center;justify-content:center;width:19px;height:19px;border:1.6px solid #EF8C1A;border-radius:50%;font-size:12px;font-weight:700;">$</span>';
        html += '  </div>';
        html += '</div>';

        appRoot.innerHTML = html;

        if (shouldFocus) {
            setTimeout(function () {
                var targetInp = document.getElementById("wcell_" + activeWeighingCell);
                if (targetInp) {
                    targetInp.focus();
                }
            }, 60);
        }
    }

    // Cập nhật tức thì tổng cột, tổng bảng và số bao khi gõ mà không làm mất bàn phím
    function updateWeighingTotalsInDom() {
        var core = window._AppCore;
        var ticket = core.getTicketById(core.getCurrentTicketId());
        if (!ticket) return;
        var rowsPerCol = Number(ticket.rowsPerCol) || 5;
        var colsPerTable = Number(ticket.colsPerTable) || 5;
        var bagsPerTable = rowsPerCol * colsPerTable;
        var decMode = Number(ticket.decimalMode) || 0;
        var bags = ticket.bags || [];
        var totalTables = Math.max(1, Math.floor(bags.length / bagsPerTable) + 1);

        var grandCount = 0;
        for (var tIdx = 0; tIdx < totalTables; tIdx++) {
            var startIdx = tIdx * bagsPerTable;
            var tableSum = 0;
            var tableCnt = 0;
            for (var c = 0; c < colsPerTable; c++) {
                var cSum = 0;
                for (var r = 0; r < rowsPerCol; r++) {
                    var bIdx = startIdx + c * rowsPerCol + r;
                    var v = Number(bags[bIdx]) || 0;
                    if (v > 0) {
                        cSum += v;
                        tableSum += v;
                        tableCnt++;
                        grandCount++;
                    }
                }
                var colEl = document.getElementById("wcolsum_" + tIdx + "_" + c);
                if (colEl) colEl.textContent = formatSumVal(cSum, decMode);
            }
            var tSumEl = document.getElementById("wtablesum_" + tIdx);
            if (tSumEl) tSumEl.textContent = formatSumVal(tableSum, decMode);
            var tCntEl = document.getElementById("wtablecnt_" + tIdx);
            if (tCntEl) tCntEl.textContent = String(tableCnt);
        }

        var rightTxtEl = document.getElementById("wbottomRightText");
        if (rightTxtEl) {
            rightTxtEl.textContent = grandCount > 0 ? "0" : "Cập nhật giá";
        }
    }

    function handleWeighingCellInput(bagIdx, inputEl) {
        var core = window._AppCore;
        var ticket = core.getTicketById(core.getCurrentTicketId());
        if (!ticket || !inputEl) return;

        var raw = inputEl.value.replace(/[^0-9.,]/g, "").replace(",", ".");
        var digitsOnly = raw.replace(/[^0-9]/g, "");
        var inputDigits = Number(ticket.inputDigits) || 2;
        var decMode = Number(ticket.decimalMode) || 0;

        if (!Array.isArray(ticket.bags)) ticket.bags = [];

        if (digitsOnly.length === 0) {
            ticket.bags[bagIdx] = 0;
            // Cắt các phần tử 0 thừa ở cuối mảng
            while (ticket.bags.length > 0 && !ticket.bags[ticket.bags.length - 1]) {
                ticket.bags.pop();
            }
            core.saveDb();
            updateWeighingTotalsInDom();
            return;
        }

        // Lưu tạm giá trị đang gõ để cộng tổng tức thì
        var tempNum = parseFloat(raw);
        if (!isNaN(tempNum)) {
            ticket.bags[bagIdx] = tempNum;
            updateWeighingTotalsInDom();
        }

        // Khi gõ đủ số chữ số quy định (VD: 2 số, 3 số, 4 số...) -> Tự động chuẩn hóa thập phân & nhảy sang ô kế tiếp!
        if (digitsOnly.length >= inputDigits) {
            var chosenDigits = digitsOnly.slice(0, inputDigits);
            var finalNum = Number(chosenDigits);
            if (decMode > 0 && raw.indexOf(".") === -1) {
                finalNum = finalNum / Math.pow(10, decMode);
            }
            finalNum = Number(finalNum.toFixed(Math.max(1, decMode)));

            inputEl.value = formatWeighingVal(finalNum, decMode);
            ticket.bags[bagIdx] = finalNum;
            undoStack.push({ index: bagIdx, prev: 0 });
            core.saveDb();
            core.haptic(15);
            playWeighingAudio(inputEl.value);

            var nextIdx = bagIdx + 1;
            activeWeighingCell = nextIdx;
            var nextInput = document.getElementById("wcell_" + nextIdx);
            if (nextInput) {
                updateWeighingTotalsInDom();
                nextInput.focus();
                nextInput.select();
            } else {
                // Nếu đã hết bảng hiện tại (ô thứ 25), tự động thêm bảng mới và nhảy sang ô 26
                renderWeighingScreen(true);
            }
        }
    }

    // ==================== 3. CÁC HỘP THOẠI TRÊN MÀN HÌNH NHẬP MÃ CÂN ====================
    // Modal Cài đặt âm thanh (Sheet 24 - 25)
    function openSoundSettingsModal() {
        var core = window._AppCore;
        weighingMenuOpen = null;
        renderWeighingScreen(false);

        var html = '<div style="padding:4px 2px;">';
        html += '  <div class="sound-modal-icon-wrap">';
        html += '    <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2"/><path d="M17 8a3 3 0 0 1 0 5M19.5 5.5a6.5 6.5 0 0 1 0 10"/></svg>';
        html += '  </div>';
        html += '  <div style="text-align:center;font-size:20px;font-weight:700;color:#094679;margin-bottom:14px;">Cài đặt âm thanh</div>';

        html += '  <div class="sound-section-title">Kiểu âm báo:</div>';
        html += '  <div class="sound-radio-row">';
        html += '    <label class="sound-radio-label"><input type="radio" name="sndMode" value="off" ' + (soundConfig.mode === "off" ? "checked" : "") + ' onchange="App.onSoundModalChange(\'mode\', \'off\')" /><span>Tắt</span></label>';
        html += '    <label class="sound-radio-label"><input type="radio" name="sndMode" value="beep" ' + (soundConfig.mode === "beep" ? "checked" : "") + ' onchange="App.onSoundModalChange(\'mode\', \'beep\')" /><span>Beep</span></label>';
        html += '    <label class="sound-radio-label"><input type="radio" name="sndMode" value="voice" ' + (soundConfig.mode === "voice" ? "checked" : "") + ' onchange="App.onSoundModalChange(\'mode\', \'voice\')" /><span>Đọc số</span></label>';
        html += '  </div>';

        html += '  <div class="sound-section-title">Giọng đọc:</div>';
        html += '  <div class="sound-radio-row" style="justify-content:flex-start;gap:64px;">';
        html += '    <label class="sound-radio-label"><input type="radio" name="sndGender" value="female" ' + (soundConfig.gender === "female" ? "checked" : "") + ' onchange="App.onSoundModalChange(\'gender\', \'female\')" /><span>Nữ</span></label>';
        html += '    <label class="sound-radio-label"><input type="radio" name="sndGender" value="male" ' + (soundConfig.gender === "male" ? "checked" : "") + ' onchange="App.onSoundModalChange(\'gender\', \'male\')" /><span>Nam</span></label>';
        html += '  </div>';

        html += '  <div class="sound-section-title">Tốc độ đọc</div>';
        html += '  <div style="display:flex;justify-content:space-between;font-size:13.5px;color:#455A64;margin-bottom:6px;"><span>Chậm</span><span>Nhanh</span></div>';
        html += '  <input type="range" min="10" max="100" value="' + soundConfig.speed + '" style="width:100%;accent-color:#1D8AE2;" oninput="App.onSoundModalChange(\'speed\', Number(this.value))" />';

        html += '  <button class="btn-listen-test" onclick="App.testSoundSettings()">';
        html += '    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8" fill="currentColor"/></svg>';
        html += '    <span>Nghe thử</span>';
        html += '  </button>';

        html += '  <div style="display:flex;justify-content:center;gap:10px;">';
        html += '    <button class="btn-save" style="min-width:64px;background:#1D8AE2;" onclick="App.saveSoundModal()">OK</button>';
        html += '    <button class="btn-cancel" style="min-width:64px;background:#6C757D;color:#FFFFFF;" onclick="App.closeDialog()">Hủy</button>';
        html += '  </div>';
        html += '</div>';

        core.showCustomDialog(html);
    }

    // Modal "Lưu ý!" Xóa nhập lại với 3 số ngẫu nhiên (Sheet 19 - 21)
    function openResetWeighingModal() {
        var core = window._AppCore;
        weighingMenuOpen = null;
        renderWeighingScreen(false);

        var n1 = Math.floor(Math.random() * 80) + 15;
        var n2 = ((n1 + 17) % 85) + 10;
        var n3 = ((n1 + 43) % 85) + 10;
        var nums = [n1, n2, n3];
        resetTargetNum = nums[Math.floor(Math.random() * 3)];

        var html = '<div style="position:relative;text-align:center;padding:6px 4px;">';
        html += '  <button onclick="App.closeDialog()" style="position:absolute;right:-10px;top:-10px;width:36px;height:36px;border:1px solid #CFD8DC;background:#FFFFFF;border-radius:4px;font-size:18px;color:#094679;cursor:pointer;">&#10005;</button>';
        html += '  <div style="width:84px;height:84px;border-radius:50%;border:3px solid #F5CBA7;background:#FFF8F0;margin:8px auto 14px auto;display:flex;align-items:center;justify-content:center;position:relative;font-size:42px;">';
        html += '    <span>🐵</span>';
        html += '    <span style="position:absolute;top:4px;right:4px;width:24px;height:24px;border-radius:50%;background:#EC407A;color:#FFFFFF;font-size:14px;font-weight:700;display:flex;align-items:center;justify-content:center;">!</span>';
        html += '  </div>';
        html += '  <div style="font-size:20px;font-weight:700;color:#094679;margin-bottom:10px;">Lưu ý!</div>';
        html += '  <p style="font-size:14.5px;color:#455A64;line-height:1.45;">Tất cả dữ liệu hiện tại sẽ bị xóa hết để nhập lại! Việc này chỉ nên thực hiện khi bạn muốn nhập lại từ đầu. Vui lòng chọn chính xác số <b style="color:#E53935;">"' + resetTargetNum + '"</b> để tiến hành xóa!</p>';
        html += '  <div class="reset-num-choices">';
        nums.forEach(function (num) {
            html += '<button class="reset-num-btn" onclick="App.confirmResetWeighingNumber(' + num + ')">' + num + '</button>';
        });
        html += '  </div>';
        html += '  <button class="btn-cancel" style="background:#6C757D;color:#FFFFFF;padding:9px 20px;" onclick="App.closeDialog()">Đóng</button>';
        html += '</div>';

        core.showCustomDialog(html);
    }

    function openQuickWeighingSettingsModal() {
        var core = window._AppCore;
        var ticket = core.getTicketById(core.getCurrentTicketId());
        if (!ticket) return;
        var html = '<div class="dialog-title">Cập Nhật Cài Đặt & Đơn Giá</div>';
        html += '<div class="form-group"><label>Tên dữ liệu / Chủ ruộng:</label>';
        html += '<input id="inpQuickWName" type="text" class="form-input" value="' + core.escapeHtml(ticket.name) + '" /></div>';
        html += '<div class="form-group"><label>Giá thu mua (đồng/kg):</label>';
        html += '<input id="inpQuickWPrice" type="number" inputmode="numeric" class="form-input" value="' + (ticket.pricePerKg || 0) + '" /></div>';
        html += '<div class="form-group"><label>Số thập phân tự động:</label>';
        html += '<select id="inpQuickWDec" class="form-input">';
        [0, 1, 2, 3].forEach(function (d) {
            html += '<option value="' + d + '"' + (Number(ticket.decimalMode) === d ? ' selected' : '') + '>' + decimalModeLabel(d) + '</option>';
        });
        html += '</select></div>';
        html += '<div class="dialog-actions">';
        html += '<button class="btn-cancel" onclick="App.closeDialog()">Hủy</button>';
        html += '<button class="btn-save" onclick="App.saveQuickWeighingSettings()">Lưu cập nhật</button>';
        html += '</div>';
        core.showCustomDialog(html);
    }

    // ==================== 4. GẮN CÁC HÀM MỚI VÀO WINDOW.APP ====================
    function attachVideoFeatures() {
        loadSavedSettings();
        var core = window._AppCore;
        if (!window.App || !core) return;

        window.App.openCreateScreen = openCreateScreen;
        window.App.onFabQuickCreate = function () {
            window._fabMenuOpen = false;
            loadSavedSettings();
            createFormState.name = generateAutoTicketCode();
            createTicketFromStateAndOpenWeighing();
        };
        window.App.onCreateFieldInput = function (field, val) {
            if (field === "name") createFormState.name = val;
            else if (field === "price") createFormState.pricePerKg = Number(val) || 0;
            else if (field === "rows") createFormState.rowsPerCol = Math.max(1, Number(val) || 5);
            else if (field === "cols") createFormState.colsPerTable = Math.max(1, Number(val) || 5);
            else if (field === "tareBags") createFormState.tareBags = Math.max(0, Number(val) || 0);
            else if (field === "tareKg") createFormState.tareKgPerUnit = Math.max(0.1, Number(val) || 1);
            else if (field === "checkOdd") createFormState.checkOdd = !!val;
            else if (field === "productType") createFormState.productType = val;
            else if (field === "note") createFormState.note = val;
        };
        window.App.openGroupRadioModal = openGroupRadioModal;
        window.App.selectCreateGroup = function (grpId) {
            createFormState.groupId = grpId;
            createFormState.highlightedField = "group";
            core.closeDialog();
            renderCreateScreen();
        };
        window.App.promptNewGroupInCreate = function () {
            var html = '<div class="dialog-title">Thêm Nhóm Mới</div>';
            html += '<div class="form-group"><label>Tên nhóm:</label><input id="inpNewGrpInCreate" type="text" class="form-input" placeholder="VD: Đông Xuân 2026" /></div>';
            html += '<div class="dialog-actions"><button class="btn-cancel" onclick="App.closeDialog()">Hủy</button><button class="btn-save" onclick="App.saveNewGroupInCreate()">Thêm</button></div>';
            core.showCustomDialog(html);
        };
        window.App.saveNewGroupInCreate = function () {
            var inp = document.getElementById("inpNewGrpInCreate");
            if (!inp || !inp.value.trim()) return;
            var db = core.getDb();
            var newId = "grp_" + Date.now();
            db.groups.push({ id: newId, name: inp.value.trim(), phone: "", collapsed: false });
            core.saveDb();
            createFormState.groupId = newId;
            createFormState.highlightedField = "group";
            core.closeDialog();
            renderCreateScreen();
        };
        window.App.openDigitsRadioModal = openDigitsRadioModal;
        window.App.selectCreateDigits = function (digits) {
            createFormState.inputDigits = Number(digits) || 2;
            createFormState.highlightedField = "digits";
            core.closeDialog();
            renderCreateScreen();
        };
        window.App.openDecimalsRadioModal = openDecimalsRadioModal;
        window.App.selectCreateDecimals = function (decMode) {
            createFormState.decimalMode = Number(decMode) || 0;
            createFormState.highlightedField = "decimals";
            core.closeDialog();
            renderCreateScreen();
        };
        window.App.toggleCreateMoreOptions = function () {
            createFormState.showMoreOptions = !createFormState.showMoreOptions;
            renderCreateScreen();
        };
        window.App.showCreateHelp = function (topic) {
            var msg = "Nhập đủ số chữ số quy định sẽ tự động nhảy sang ô tiếp theo.";
            if (topic === "decimals") msg = "Tự động chèn dấu thập phân (VD: 1 [000->00.0] sẽ đổi 646 thành 64.6 kg).";
            else if (topic === "rows" || topic === "cols") msg = "Cấu hình số hàng và số cột cho mỗi bảng cân (mặc định 5x5 = 25 bao/bảng).";
            else if (topic === "tare") msg = "Khai báo định mức trừ bì tự động (VD: 8 bao = 1 kí bì).";
            core.showToast(msg);
        };
        window.App.submitCreateTicket = createTicketFromStateAndOpenWeighing;

        // Màn hình Nhập Mã Cân
        window.App.openWeighingScreen = openWeighingScreen;
        window.App.finishWeighingToDetail = function () {
            var ticket = core.getTicketById(core.getCurrentTicketId());
            if (ticket && Array.isArray(ticket.bags)) {
                // Lọc bỏ các ô trống (0) ở cuối
                ticket.bags = ticket.bags.filter(function (v) { return Number(v) > 0; });
                ticket.decimals = Number(ticket.decimalMode) > 0 ? Number(ticket.decimalMode) : 1;
                core.saveDb();
            }
            showLoadingTransition(function () {
                core.renderDetailScreen();
                window.scrollTo(0, 0);
            }, 220);
        };
        window.App.onWeighingCellFocus = function (bIdx) {
            activeWeighingCell = bIdx;
        };
        window.App.onWeighingCellInput = handleWeighingCellInput;
        window.App.onWeighingCellKeyDown = function (ev, bIdx) {
            if (ev.key === "Enter") {
                ev.preventDefault();
                var nextIdx = bIdx + 1;
                var nextEl = document.getElementById("wcell_" + nextIdx);
                if (nextEl) {
                    nextEl.focus();
                    nextEl.select();
                } else {
                    activeWeighingCell = nextIdx;
                    renderWeighingScreen(true);
                }
            }
        };
        window.App.toggleWeighingMenu = function (menuName) {
            core.haptic(12);
            weighingMenuOpen = (weighingMenuOpen === menuName) ? null : menuName;
            renderWeighingScreen(false);
        };
        window.App.setWeighingInputDigits = function (digits) {
            var ticket = core.getTicketById(core.getCurrentTicketId());
            if (ticket) {
                ticket.inputDigits = Number(digits) || 2;
                createFormState.inputDigits = ticket.inputDigits;
                saveQuickSettings();
                core.saveDb();
            }
            weighingMenuOpen = null;
            renderWeighingScreen(true);
        };
        window.App.undoLastWeighingCell = function () {
            var ticket = core.getTicketById(core.getCurrentTicketId());
            if (!ticket || !Array.isArray(ticket.bags) || ticket.bags.length === 0) {
                core.showToast("Chưa có dữ liệu để hoàn tác");
                return;
            }
            ticket.bags.pop();
            activeWeighingCell = ticket.bags.length;
            core.saveDb();
            renderWeighingScreen(true);
            core.showToast("Đã hoàn tác ô vừa nhập");
        };
        window.App.openSoundSettingsModal = openSoundSettingsModal;
        window.App.onSoundModalChange = function (key, val) {
            soundConfig[key] = val;
        };
        window.App.testSoundSettings = function () {
            playWeighingAudio("65");
        };
        window.App.saveSoundModal = function () {
            saveSoundSettings();
            core.closeDialog();
            core.showToast("Đã lưu cài đặt âm thanh!");
        };
        window.App.toggleWeighingCheckOdd = function () {
            var ticket = core.getTicketById(core.getCurrentTicketId());
            if (ticket) {
                ticket.checkOdd = !ticket.checkOdd;
                core.saveDb();
            }
            weighingMenuOpen = null;
            renderWeighingScreen(false);
        };
        window.App.openResetWeighingModal = openResetWeighingModal;
        window.App.confirmResetWeighingNumber = function (chosenNum) {
            if (Number(chosenNum) !== Number(resetTargetNum)) {
                core.showToast("Số xác nhận chưa đúng! Vui lòng chọn số " + resetTargetNum);
                return;
            }
            var ticket = core.getTicketById(core.getCurrentTicketId());
            if (ticket) {
                ticket.bags = [];
                core.saveDb();
            }
            activeWeighingCell = 0;
            showLoadingTransition(function () {
                renderWeighingScreen(true);
            }, 260);
        };
        window.App.openWeighingGuideModal = function () {
            weighingMenuOpen = null;
            renderWeighingScreen(false);
            var html = '<div class="dialog-title">Hướng Dẫn Nhập Mã Cân</div>';
            html += '<div style="font-size:14.5px;color:#37474F;line-height:1.5;display:flex;flex-direction:column;gap:8px;">';
            html += '  <div>• <b>Nhập [2]..[6] số:</b> Khi bạn gõ đủ số chữ số đã chọn trên thanh tiêu đề, con trỏ sẽ tự động nhảy xuống ô tiếp theo trong cột.</div>';
            html += '  <div>• <b>Cài đặt âm thanh:</b> Bật đọc số bằng giọng nói tiếng Việt hoặc tiếng Beep mỗi khi nhập xong 1 bao.</div>';
            html += '  <div>• <b>TÍNH TIỀN:</b> Sau khi cân xong, bấm nút <b>TÍNH TIỀN</b> ở góc trái trên cùng để xem bảng tổng hợp 13 chỉ số và thành tiền.</div>';
            html += '</div>';
            html += '<div class="dialog-actions"><button class="btn-save" onclick="App.closeDialog()">Đã hiểu</button></div>';
            core.showCustomDialog(html);
        };
        window.App.openQuickWeighingSettingsModal = openQuickWeighingSettingsModal;
        window.App.saveQuickWeighingSettings = function () {
            var ticket = core.getTicketById(core.getCurrentTicketId());
            if (!ticket) return;
            var nInp = document.getElementById("inpQuickWName");
            var pInp = document.getElementById("inpQuickWPrice");
            var dInp = document.getElementById("inpQuickWDec");
            if (nInp && nInp.value.trim()) ticket.name = nInp.value.trim();
            if (pInp) ticket.pricePerKg = Math.max(0, Number(pInp.value) || 0);
            if (dInp) ticket.decimalMode = Number(dInp.value) || 0;
            core.saveDb();
            core.closeDialog();
            renderWeighingScreen(false);
            core.showToast("Đã cập nhật cài đặt phiếu cân!");
        };

        // Các mục còn lại trong FAB Menu: Quét liên kết, Thêm từ File, Dữ liệu đám mây, Thùng rác
        window.App.onFabScanLink = function () {
            window._fabMenuOpen = false;
            core.renderHomeScreen();
            var html = '<div class="dialog-title">Quét Liên Kết / Mã QR</div>';
            html += '<p style="font-size:14px;color:#455A64;margin-bottom:10px;">Dán mã liên kết hoặc dữ liệu phiếu cân được chia sẻ để nhập nhanh vào máy:</p>';
            html += '<textarea id="inpQrLinkData" class="form-input" style="height:100px;padding:8px;" placeholder="Dán liên kết hoặc nội dung phiếu cân..."></textarea>';
            html += '<div class="dialog-actions"><button class="btn-cancel" onclick="App.closeDialog()">Đóng</button><button class="btn-save" onclick="App.closeDialog();App.openCreateScreen()">Tạo phiếu mới</button></div>';
            core.showCustomDialog(html);
        };
        window.App.onFabImportFile = function () {
            window._fabMenuOpen = false;
            var db = core.getDb();
            var jsonStr = JSON.stringify(db, null, 2);
            var html = '<div class="dialog-title">Thêm Từ Tệp Đã Lưu / Sao Lưu</div>';
            html += '<p style="font-size:13.5px;color:#455A64;margin-bottom:8px;">Sao chép hoặc dán dữ liệu tệp sao lưu Sổ Cân Lúa (.json):</p>';
            html += '<textarea id="inpBackupJson" class="form-input" style="height:130px;padding:8px;font-size:12px;font-family:monospace;">' + core.escapeHtml(jsonStr) + '</textarea>';
            html += '<div class="dialog-actions"><button class="btn-cancel" onclick="App.closeDialog()">Đóng</button><button class="btn-save" onclick="App.importJsonFromTextarea()">Nạp dữ liệu</button></div>';
            core.showCustomDialog(html);
        };
        window.App.importJsonFromTextarea = function () {
            var ta = document.getElementById("inpBackupJson");
            if (!ta || !ta.value.trim()) return;
            try {
                var parsed = JSON.parse(ta.value);
                if (parsed && Array.isArray(parsed.groups) && Array.isArray(parsed.tickets)) {
                    var db = core.getDb();
                    db.groups = parsed.groups;
                    db.tickets = parsed.tickets;
                    core.saveDb();
                    core.closeDialog();
                    core.renderHomeScreen();
                    core.showToast("Đã nạp dữ liệu từ tệp thành công!");
                } else {
                    core.showToast("Định dạng tệp không hợp lệ!");
                }
            } catch (e) {
                core.showToast("Lỗi đọc dữ liệu JSON!");
            }
        };
        window.App.onFabCloudData = function () {
            window._fabMenuOpen = false;
            core.renderHomeScreen();
            var html = '<div class="dialog-title">☁️ Dữ Liệu Đám Mây</div>';
            html += '<p style="font-size:14px;color:#37474F;margin-bottom:12px;">Tất cả phiếu cân đang được lưu tự động an toàn trong bộ nhớ máy Samsung Galaxy S24 FE.</p>';
            html += '<div class="dialog-actions"><button class="btn-cancel" onclick="App.closeDialog()">Đóng</button><button class="btn-save" onclick="App.closeDialog();App.onFabImportFile()">Xuất / Nhập File</button></div>';
            core.showCustomDialog(html);
        };
        window.App.onFabTrash = function () {
            window._fabMenuOpen = false;
            core.renderHomeScreen();
            var db = core.getDb();
            var trash = Array.isArray(db.trash) ? db.trash : [];
            var html = '<div class="dialog-title">🗑️ Thùng Rác (' + trash.length + ')</div>';
            if (trash.length === 0) {
                html += '<p style="font-size:14.5px;color:#607D8B;padding:12px 0;">Thùng rác hiện đang trống.</p>';
            } else {
                html += '<div style="max-height:260px;overflow-y:auto;">';
                trash.forEach(function (t, idx) {
                    html += '<div style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid #ECEFF1;">';
                    html += '  <div><div style="font-weight:700;color:#094679;">' + core.escapeHtml(t.name) + '</div><div style="font-size:12px;color:#78909C;">' + core.escapeHtml(t.date || "") + '</div></div>';
                    html += '  <button class="btn-save" style="padding:6px 12px;font-size:13px;" onclick="App.restoreFromTrash(' + idx + ')">Khôi phục</button>';
                    html += '</div>';
                });
                html += '</div>';
            }
            html += '<div class="dialog-actions"><button class="btn-cancel" onclick="App.closeDialog()">Đóng</button></div>';
            core.showCustomDialog(html);
        };
        window.App.restoreFromTrash = function (idx) {
            var db = core.getDb();
            if (!Array.isArray(db.trash) || !db.trash[idx]) return;
            var item = db.trash.splice(idx, 1)[0];
            db.tickets.unshift(item);
            core.saveDb();
            core.closeDialog();
            core.renderHomeScreen();
            core.showToast("Đã khôi phục phiếu " + item.name);
        };

        // ==================== 5. TÍNH NĂNG XUẤT FILE EXCEL (.XLSX) ====================
        function cellS(val, styleIdx) {
            return { v: val == null ? "" : String(val), s: styleIdx || 0, t: "s" };
        }

        function cellN(val, styleIdx) {
            var num = Number(val) || 0;
            return { v: num, s: styleIdx || 0, t: "n" };
        }

        // Tạo Sheet chi tiết 1 phiếu cân (Bao gồm bảng 13 chỉ số + các bảng lưới cân 25 bao/bảng)
        function buildTicketDetailSheet(ticket) {
            var st = core.calcTicketStats(ticket);
            var grp = core.getGroupById(ticket.groupId);
            var grpName = grp ? grp.name : "Mặc định";
            var dateTimeStr = core.formatDisplayDateTime ? core.formatDisplayDateTime(ticket.date, ticket.time) : ((ticket.date || "") + " " + (ticket.time || ""));
            var rowsPerCol = Number(ticket.rowsPerCol) || 5;
            var colsPerTable = Number(ticket.colsPerTable) || 5;
            var bagsPerTable = rowsPerCol * colsPerTable;
            var bags = Array.isArray(ticket.bags) ? ticket.bags : [];

            var rows = [];
            var merges = [];

            // Dòng 1: Tiêu đề lớn
            rows.push([
                cellS("PHIẾU CÂN LÚA - " + (ticket.name || "").toUpperCase(), 1),
                cellS("", 1), cellS("", 1), cellS("", 1), cellS("", 1)
            ]);
            merges.push("A1:E1");

            // Dòng 2: Thông tin nông sản, nhóm, ngày giờ
            rows.push([
                cellS("Nông sản: " + (ticket.productType || "Lúa") + "   |   Nhóm: " + grpName + "   |   Ngày cân: " + dateTimeStr, 2),
                cellS("", 2), cellS("", 2), cellS("", 2), cellS("", 2)
            ]);
            merges.push("A2:E2");

            // Dòng 3: Trống
            rows.push([]);

            // Dòng 4: Header bảng 13 thông số tổng hợp
            rows.push([
                cellS("CHỈ TIÊU TỔNG HỢP", 11),
                cellS("GIÁ TRỊ", 11),
                cellS("ĐƠN VỊ", 11),
                cellS("DIỄN GIẢI / GHI CHÚ", 11),
                cellS("", 11)
            ]);
            merges.push("D4:E4");

            var moneyTotalWords = window.readMoneyVietnamese ? window.readMoneyVietnamese(st.totalAmount) : "";
            var moneyPayWords = window.readMoneyVietnamese ? window.readMoneyVietnamese(st.remainingPay) : "";

            // 13 dòng chỉ số chuẩn theo giao diện Sổ Cân Lúa 2.0
            var summaryItems = [
                { label: "1. Tổng KL", val: st.totalKg, isNum: true, sVal: 4, unit: "KG", note: "Tổng khối lượng lúa cân được" },
                { label: "2. Tổng số bao", val: st.bagCount, isNum: true, sVal: 5, unit: "SL", note: "Tổng số bao đã cân" },
                { label: "3. Trừ bì", val: st.tareKg, isNum: true, sVal: 4, unit: "KG", note: ticket.tareMode === "rate" && ticket.tareRate ? ("Định mức " + ticket.tareRate + " bao/kg") : "Trừ khối lượng vỏ bao" },
                { label: "4. Khấu hao", val: st.deductionKg, isNum: true, sVal: 4, unit: "KG", note: "Trừ tạp chất / độ ẩm" },
                { label: "5. KL còn lại", val: st.netKg, isNum: true, sVal: 7, unit: "KG", note: "= Tổng KL - Trừ bì - Khấu hao" },
                { label: "6. Đơn giá", val: st.pricePerKg, isNum: true, sVal: 6, unit: "Đ/KG", note: "Giá thu mua 1 kg" },
                { label: "7. Thành tiền", val: st.totalAmount, isNum: true, sVal: 6, unit: "Đ", note: moneyTotalWords },
                { label: "8. Tiền đặt cọc", val: st.deposit, isNum: true, sVal: 8, unit: "Đ", note: "Tiền cọc ứng trước" },
                { label: "9. Đã trả", val: st.paid, isNum: true, sVal: 8, unit: "Đ", note: "Tiền đã thanh toán" },
                { label: "10. Thanh toán (Còn lại)", val: st.remainingPay, isNum: true, sVal: 8, unit: "Đ", note: moneyPayWords },
                { label: "11. Diện tích", val: st.area, isNum: true, sVal: 9, unit: ticket.areaUnit || "ĐVT", note: "Diện tích canh tác" },
                { label: "12. Bình quân", val: st.avgYield, isNum: true, sVal: 9, unit: "KG/" + (ticket.areaUnit || "ĐVT"), note: "Năng suất bình quân" },
                { label: "13. Ghi chú", val: ticket.note || "", isNum: false, sVal: 15, unit: "i", note: "" }
            ];

            summaryItems.forEach(function (item) {
                var rIdx = rows.length + 1;
                rows.push([
                    cellS(item.label, 3),
                    item.isNum ? cellN(item.val, item.sVal) : cellS(item.val, item.sVal),
                    cellS(item.unit, 10),
                    cellS(item.note, 15),
                    cellS("", 15)
                ]);
                merges.push("D" + rIdx + ":E" + rIdx);
            });

            rows.push([]);

            // Bảng lưới cân 25 bao / bảng (Chia theo đúng hàng & cột của phiếu cân)
            var totalTables = Math.max(1, Math.ceil(bags.length / bagsPerTable));
            for (var tIdx = 0; tIdx < totalTables; tIdx++) {
                var startBagIdx = tIdx * bagsPerTable;
                var endBagNum = (tIdx + 1) * bagsPerTable;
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

                var tableSumKg = Number((tableSumTenths / 10).toFixed(1));

                // Tiêu đề mỗi bảng (VD: BẢNG CÂN SỐ 1 [Bao 1 - 25] | Tổng bảng: 1599.2 KG)
                var titleRowNum = rows.length + 1;
                var tblTitleRow = [
                    cellS("BẢNG CÂN SỐ " + (tIdx + 1) + " (Bao " + (startBagIdx + 1) + " - " + endBagNum + ")", 2),
                    cellS("", 2),
                    cellS("", 2),
                    cellS("Tổng bảng " + (tIdx + 1) + ":", 14),
                    cellN(tableSumKg, 14)
                ];
                for (var extraC = 5; extraC < colsPerTable; extraC++) {
                    tblTitleRow.push(cellS("", 2));
                }
                rows.push(tblTitleRow);
                merges.push("A" + titleRowNum + ":C" + titleRowNum);

                // Dòng Header cột: Cột 5, Cột 10, Cột 15, Cột 20, Cột 25...
                var headerCells = [];
                for (var c = 0; c < colsPerTable; c++) {
                    var colBadgeNum = startBagIdx + (c + 1) * rowsPerCol;
                    headerCells.push(cellS("Cột " + colBadgeNum, 11));
                }
                rows.push(headerCells);

                // Các dòng số cân từng bao
                for (var r = 0; r < rowsPerCol; r++) {
                    var bagRow = [];
                    for (var c = 0; c < colsPerTable; c++) {
                        var bIdx = startBagIdx + c * rowsPerCol + r;
                        if (bIdx < bags.length && Number(bags[bIdx]) > 0) {
                            bagRow.push(cellN(Number(bags[bIdx]), 12));
                        } else {
                            bagRow.push(cellS("", 16));
                        }
                    }
                    rows.push(bagRow);
                }

                // Dòng cộng tổng từng cột
                var sumRow = [];
                for (var c = 0; c < colsPerTable; c++) {
                    sumRow.push(cellN(Number((colSumsTenths[c] / 10).toFixed(1)), 13));
                }
                rows.push(sumRow);

                // Dòng chân bảng
                var footerRow = [
                    cellS("TỔNG BẢNG " + (tIdx + 1) + " (KG)", 14),
                    cellN(tableSumKg, 14),
                    cellS("Phạm vi bao:", 10),
                    cellS((startBagIdx + 1) + " - " + endBagNum, 11),
                    cellS("", 10)
                ];
                rows.push(footerRow);
                rows.push([]);
            }

            var colWidths = [24, 18, 15, 18, 22];
            for (var k = 5; k < colsPerTable; k++) colWidths.push(15);

            return {
                name: "Phiếu " + (ticket.name || "Cân Lúa"),
                colWidths: colWidths,
                rows: rows,
                merges: merges
            };
        }

        // Tạo Sheet liệt kê dọc từng bao từ Bao #1 đến Bao #N
        function buildTicketBagListSheet(ticket) {
            var bags = Array.isArray(ticket.bags) ? ticket.bags : [];
            var rowsPerCol = Number(ticket.rowsPerCol) || 5;
            var colsPerTable = Number(ticket.colsPerTable) || 5;
            var bagsPerTable = rowsPerCol * colsPerTable;

            var rows = [];
            var merges = [];

            rows.push([
                cellS("DANH SÁCH CHI TIẾT TỪNG BAO LÚA - " + (ticket.name || "").toUpperCase(), 1),
                cellS("", 1), cellS("", 1), cellS("", 1), cellS("", 1)
            ]);
            merges.push("A1:E1");
            rows.push([]);

            rows.push([
                cellS("STT Bao", 11),
                cellS("Bảng số", 11),
                cellS("Cột", 11),
                cellS("Hàng", 11),
                cellS("Khối lượng (KG)", 11)
            ]);

            var totalTenths = 0;
            for (var i = 0; i < bags.length; i++) {
                var w = Number(bags[i]) || 0;
                totalTenths += Math.round(w * 10);
                var tblNum = Math.floor(i / bagsPerTable) + 1;
                var colBadge = (Math.floor(i / rowsPerCol) + 1) * rowsPerCol;
                var rowInCol = (i % rowsPerCol) + 1;
                rows.push([
                    cellN(i + 1, 16),
                    cellN(tblNum, 16),
                    cellS("Cột " + colBadge, 16),
                    cellN(rowInCol, 16),
                    cellN(w, 12)
                ]);
            }

            rows.push([
                cellS("TỔNG CỘNG (" + bags.length + " BAO)", 3),
                cellS("", 3),
                cellS("", 3),
                cellS("", 3),
                cellN(Number((totalTenths / 10).toFixed(1)), 14)
            ]);
            var lastRow = rows.length;
            merges.push("A" + lastRow + ":D" + lastRow);

            return {
                name: "DS Từng Bao (" + bags.length + ")",
                colWidths: [14, 14, 16, 14, 20],
                rows: rows,
                merges: merges
            };
        }

        function buildTicketWorkbook(ticket) {
            var safeCode = (ticket.name || "PhieuCan").replace(/[^a-zA-Z0-9_-]/g, "_");
            var safeDate = (ticket.date || "2026").replace(/[^0-9-]/g, "");
            return {
                fileName: "PhieuCanLua_" + safeCode + "_" + safeDate + ".xlsx",
                sheets: [
                    buildTicketDetailSheet(ticket),
                    buildTicketBagListSheet(ticket)
                ]
            };
        }

        // Tạo Workbook xuất Excel theo Nhóm hoặc Toàn bộ Sổ Cân Lúa
        function buildGroupOrAllWorkbook(groupIdOrNull) {
            var db = core.getDb();
            var grp = groupIdOrNull ? core.getGroupById(groupIdOrNull) : null;
            var titleText = grp ? ("NHÓM: " + grp.name.toUpperCase()) : "TOÀN BỘ SỔ CÂN LÚA 2.0";
            var tickets = db.tickets.filter(function (t) {
                return !groupIdOrNull || t.groupId === groupIdOrNull;
            });

            var rows = [];
            var merges = [];

            rows.push([
                cellS("BÁO CÁO TỔNG HỢP SỔ CÂN LÚA - " + titleText, 1),
                cellS("", 1), cellS("", 1), cellS("", 1), cellS("", 1), cellS("", 1), cellS("", 1),
                cellS("", 1), cellS("", 1), cellS("", 1), cellS("", 1), cellS("", 1), cellS("", 1), cellS("", 1)
            ]);
            merges.push("A1:N1");

            var grandBags = 0;
            var grandTotalKg = 0;
            var grandTareKg = 0;
            var grandDeductKg = 0;
            var grandNetKg = 0;
            var grandAmount = 0;
            var grandDeposit = 0;
            var grandPaid = 0;
            var grandRemain = 0;

            tickets.forEach(function (t) {
                var st = core.calcTicketStats(t);
                grandBags += st.bagCount;
                grandTotalKg += st.totalKg;
                grandTareKg += st.tareKg;
                grandDeductKg += st.deductionKg;
                grandNetKg += st.netKg;
                grandAmount += st.totalAmount;
                grandDeposit += st.deposit;
                grandPaid += st.paid;
                grandRemain += st.remainingPay;
            });

            rows.push([
                cellS("Tổng số phiếu: " + tickets.length + "   |   Tổng số bao: " + core.fmtInt(grandBags) + " bao   |   Tổng KL: " + core.fmtKgWithComma(grandTotalKg, 1) + " KG   |   Tổng thành tiền: " + core.fmtInt(grandAmount) + " Đ", 2),
                cellS("", 2), cellS("", 2), cellS("", 2), cellS("", 2), cellS("", 2), cellS("", 2),
                cellS("", 2), cellS("", 2), cellS("", 2), cellS("", 2), cellS("", 2), cellS("", 2), cellS("", 2)
            ]);
            merges.push("A2:N2");
            rows.push([]);

            // Bảng tổng hợp các phiếu cân
            rows.push([
                cellS("STT", 11),
                cellS("Mã phiếu / Chủ ruộng", 11),
                cellS("Nhóm", 11),
                cellS("Nông sản", 11),
                cellS("Ngày cân", 11),
                cellS("Số bao (SL)", 11),
                cellS("Tổng KL (KG)", 11),
                cellS("Trừ bì (KG)", 11),
                cellS("Khấu hao (KG)", 11),
                cellS("KL còn lại (KG)", 11),
                cellS("Đơn giá (Đ/KG)", 11),
                cellS("Thành tiền (Đ)", 11),
                cellS("Đã trả + Cọc (Đ)", 11),
                cellS("Còn thanh toán (Đ)", 11)
            ]);

            tickets.forEach(function (t, idx) {
                var st = core.calcTicketStats(t);
                var gObj = core.getGroupById(t.groupId);
                var gName = gObj ? gObj.name : "Mặc định";
                var dtStr = core.formatDisplayDateTime ? core.formatDisplayDateTime(t.date, t.time) : (t.date || "");
                rows.push([
                    cellN(idx + 1, 16),
                    cellS(t.name || "", 15),
                    cellS(gName, 16),
                    cellS(t.productType || "Lúa", 16),
                    cellS(dtStr, 16),
                    cellN(st.bagCount, 5),
                    cellN(st.totalKg, 4),
                    cellN(st.tareKg, 12),
                    cellN(st.deductionKg, 12),
                    cellN(st.netKg, 7),
                    cellN(st.pricePerKg, 5),
                    cellN(st.totalAmount, 6),
                    cellN(st.deposit + st.paid, 8),
                    cellN(st.remainingPay, 8)
                ]);
            });

            // Dòng tổng cộng cuối bảng
            rows.push([
                cellS("TỔNG CỘNG", 3),
                cellS(tickets.length + " phiếu cân", 3),
                cellS("", 3),
                cellS("", 3),
                cellS("", 3),
                cellN(grandBags, 5),
                cellN(Number(grandTotalKg.toFixed(1)), 4),
                cellN(Number(grandTareKg.toFixed(1)), 4),
                cellN(Number(grandDeductKg.toFixed(1)), 4),
                cellN(Number(grandNetKg.toFixed(1)), 7),
                cellS("", 10),
                cellN(grandAmount, 6),
                cellN(grandDeposit + grandPaid, 8),
                cellN(grandRemain, 8)
            ]);

            var sheets = [
                {
                    name: "Tổng hợp",
                    colWidths: [7, 22, 16, 12, 18, 13, 16, 13, 14, 16, 15, 18, 18, 18],
                    rows: rows,
                    merges: merges
                }
            ];

            // Đính kèm thêm từng Sheet chi tiết cho mỗi phiếu cân
            tickets.forEach(function (t, idx) {
                var detailSh = buildTicketDetailSheet(t);
                detailSh.name = (idx + 1) + "." + (t.name || "Phieu");
                sheets.push(detailSh);
            });

            var now = new Date();
            var dTag = now.getFullYear() + String(now.getMonth() + 1).padStart(2, "0") + String(now.getDate()).padStart(2, "0");
            var fName = grp
                ? ("SoCanLua_Nhom_" + grp.name.replace(/[^a-zA-Z0-9_-]/g, "_") + "_" + dTag + ".xlsx")
                : ("SoCanLua_ToanBo_" + dTag + ".xlsx");

            return {
                fileName: fName,
                sheets: sheets
            };
        }

        // Fallback tải xuống trên trình duyệt máy tính nếu không chạy trong WebView Android
        function downloadWorkbookBrowserFallback(wb) {
            var html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="UTF-8"><style>table{border-collapse:collapse;margin-bottom:20px;font-family:Arial,sans-serif;}td,th{border:1px solid #90A4AE;padding:6px 10px;font-size:13px;}.s1{background:#094679;color:#FFF;font-weight:bold;font-size:16px;text-align:center;}.s2{background:#E3F2FD;color:#094679;font-weight:bold;text-align:center;}.s3{background:#094679;color:#FFF;font-weight:bold;}.s11{background:#1580D8;color:#FFF;font-weight:bold;text-align:center;}.s13{background:#FFF8E1;color:#094679;font-weight:bold;text-align:center;}.s14{background:#F3E5F5;color:#7B1FA2;font-weight:bold;text-align:center;}</style></head><body>';
            (wb.sheets || []).forEach(function (sh) {
                html += '<h3>' + core.escapeHtml(sh.name) + '</h3><table>';
                (sh.rows || []).forEach(function (r) {
                    html += '<tr>';
                    (r || []).forEach(function (c) {
                        var cls = c && c.s ? (' class="s' + c.s + '"') : '';
                        html += '<td' + cls + '>' + core.escapeHtml(c && c.v != null ? c.v : '') + '</td>';
                    });
                    html += '</tr>';
                });
                html += '</table>';
            });
            html += '</body></html>';

            var blob = new Blob(["\uFEFF" + html], { type: "application/vnd.ms-excel;charset=utf-8" });
            var url = URL.createObjectURL(blob);
            var a = document.createElement("a");
            a.href = url;
            a.download = (wb.fileName || "SoCanLua.xlsx").replace(/\.xlsx$/i, ".xls");
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
        }

        var _lastExportedWorkbook = null;

        function executeExcelExport(wb, actionMode) {
            core.haptic(20);
            _lastExportedWorkbook = wb;

            if (window.AndroidBridge && typeof window.AndroidBridge.exportExcelXlsx === "function") {
                var res = window.AndroidBridge.exportExcelXlsx(JSON.stringify(wb), actionMode || "save");
                if (res && res.indexOf("OK:") === 0) {
                    var savedPath = res.slice(3);
                    var html = '<div style="text-align:center;padding:6px 4px;">';
                    html += '  <div style="width:58px;height:58px;border-radius:50%;background:#E8F5E9;color:#1D6F42;display:flex;align-items:center;justify-content:center;margin:0 auto 10px auto;">';
                    html += '    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>';
                    html += '  </div>';
                    html += '  <div style="font-size:18px;font-weight:700;color:#1D6F42;margin-bottom:6px;">Xuất File Excel Thành Công!</div>';
                    html += '  <div style="font-size:13.5px;color:#37474F;background:#F4F7FA;border:1px solid #CFD8DC;border-radius:8px;padding:10px;margin-bottom:12px;word-break:break-all;text-align:left;">';
                    html += '    <div>📄 <b>Tên file:</b> ' + core.escapeHtml(wb.fileName) + '</div>';
                    html += '    <div style="margin-top:4px;">📂 <b>Vị trí lưu:</b> ' + core.escapeHtml(savedPath) + '</div>';
                    html += '    <div style="margin-top:4px;font-size:12px;color:#546E7A;">(Mở ứng dụng <b>File của bạn / My Files ➔ Tải về / Downloads ➔ SoCanLua</b> trên Samsung Galaxy S24 FE)</div>';
                    html += '  </div>';
                    html += '  <div style="display:flex;flex-direction:column;gap:8px;">';
                    html += '    <button class="btn-save" style="background:#1D6F42;width:100%;" onclick="App.reActionLastExcel(\'open\')">📂 Mở xem ngay bằng Excel / WPS</button>';
                    html += '    <button class="btn-save" style="background:#1580D8;width:100%;" onclick="App.reActionLastExcel(\'share\')">📤 Gửi file Excel qua Zalo / Messenger</button>';
                    html += '    <button class="btn-cancel" style="width:100%;" onclick="App.closeDialog()">Đóng</button>';
                    html += '  </div>';
                    html += '</div>';
                    core.showCustomDialog(html);
                } else {
                    core.showToast("Lỗi khi xuất Excel: " + res);
                }
            } else if (location.protocol.indexOf("http") === 0) {
                fetch("/api/export-excel", {
                    method: "POST",
                    headers: { "Content-Type": "application/json; charset=UTF-8" },
                    body: JSON.stringify(wb)
                }).then(function (r) { return r.json(); }).then(function (d) {
                    core.closeDialog();
                    core.showToast("✅ Đã lưu file Excel tại: " + (d.savedPath || wb.fileName));
                }).catch(function () {
                    downloadWorkbookBrowserFallback(wb);
                    core.closeDialog();
                });
            } else {
                downloadWorkbookBrowserFallback(wb);
                core.closeDialog();
                core.showToast("Đã tải xuống file Excel: " + wb.fileName);
            }
        }

        function openExportTicketExcelModal() {
            var ticket = core.getTicketById(core.getCurrentTicketId());
            if (!ticket) return;
            weighingMenuOpen = null;
            var st = core.calcTicketStats(ticket);

            var html = '<div class="dialog-title" style="color:#1D6F42;display:flex;align-items:center;gap:8px;">';
            html += '  <span>📊 Xuất Excel Phiếu: ' + core.escapeHtml(ticket.name.toUpperCase()) + '</span>';
            html += '</div>';
            html += '<div style="font-size:13.5px;color:#455A64;background:#F1F8E9;border:1px solid #C5E1A5;border-radius:8px;padding:10px;margin-bottom:12px;">';
            html += '  <div>• <b>Tổng khối lượng:</b> ' + core.fmtKgWithComma(st.totalKg, 1) + ' KG (' + st.bagCount + ' bao)</div>';
            html += '  <div>• <b>KL còn lại:</b> ' + core.fmtKgWithComma(st.netKg, 1) + ' KG × ' + core.fmtInt(st.pricePerKg) + ' Đ/KG</div>';
            html += '  <div>• <b>Thành tiền:</b> <b style="color:#E64A19;">' + core.fmtInt(st.totalAmount) + ' Đ</b></div>';
            html += '  <div style="margin-top:4px;font-size:12px;color:#2E7D32;">✔ File <b>.xlsx</b> gồm đầy đủ bảng 13 chỉ số tổng hợp, các bảng cân 25 bao/bảng và sheet danh sách chi tiết từng bao.</div>';
            html += '</div>';
            html += '<div style="display:flex;flex-direction:column;gap:8px;">';
            html += '  <button class="btn-save" style="background:#1D6F42;width:100%;display:flex;align-items:center;justify-content:center;gap:8px;" onclick="App.doExportCurrentTicketExcel(\'save\')">📥 Lưu vào máy (Tải về / Download)</button>';
            html += '  <button class="btn-save" style="background:#1580D8;width:100%;display:flex;align-items:center;justify-content:center;gap:8px;" onclick="App.doExportCurrentTicketExcel(\'share\')">📤 Xuất & Chia sẻ qua Zalo / Messenger</button>';
            html += '  <button class="btn-save" style="background:#00796B;width:100%;display:flex;align-items:center;justify-content:center;gap:8px;" onclick="App.doExportCurrentTicketExcel(\'open\')">📂 Xuất & Mở xem ngay trên Excel</button>';
            html += '</div>';
            html += '<div class="dialog-actions"><button class="btn-cancel" onclick="App.closeDialog()">Hủy</button></div>';
            core.showCustomDialog(html);
        }

        function openExportGroupExcelModal(grpId) {
            var grp = core.getGroupById(grpId);
            if (!grp) return;
            var st = core.calcGroupStats(grpId);

            var html = '<div class="dialog-title" style="color:#1D6F42;">📊 Xuất Excel Nhóm: ' + core.escapeHtml(grp.name) + '</div>';
            html += '<div style="font-size:13.5px;color:#455A64;background:#F1F8E9;border:1px solid #C5E1A5;border-radius:8px;padding:10px;margin-bottom:12px;">';
            html += '  <div>• <b>Số phiếu cân:</b> ' + st.ticketCount + ' phiếu (' + core.fmtInt(st.totalBags) + ' bao)</div>';
            html += '  <div>• <b>Tổng khối lượng:</b> ' + core.fmtKgWithComma(st.totalKg, 1) + ' KG</div>';
            html += '  <div>• <b>Tổng thành tiền:</b> <b style="color:#E64A19;">' + core.fmtInt(st.totalMoney) + ' Đ</b></div>';
            html += '  <div style="margin-top:4px;font-size:12px;color:#2E7D32;">✔ File <b>.xlsx</b> gồm Sheet Tổng Hợp Nhóm và các Sheet chi tiết từng phiếu cân.</div>';
            html += '</div>';
            html += '<div style="display:flex;flex-direction:column;gap:8px;">';
            html += '  <button class="btn-save" style="background:#1D6F42;width:100%;" onclick="App.doExportGroupExcel(\'' + grp.id + '\', \'save\')">📥 Lưu vào máy (Tải về / Download)</button>';
            html += '  <button class="btn-save" style="background:#1580D8;width:100%;" onclick="App.doExportGroupExcel(\'' + grp.id + '\', \'share\')">📤 Xuất & Chia sẻ qua Zalo / Messenger</button>';
            html += '  <button class="btn-save" style="background:#00796B;width:100%;" onclick="App.doExportGroupExcel(\'' + grp.id + '\', \'open\')">📂 Xuất & Mở xem ngay trên Excel</button>';
            html += '</div>';
            html += '<div class="dialog-actions"><button class="btn-cancel" onclick="App.closeDialog()">Hủy</button></div>';
            core.showCustomDialog(html);
        }

        function openExportAllExcelModal() {
            window._fabMenuOpen = false;
            var db = core.getDb();
            if (core.getScreen() === "home") {
                core.renderHomeScreen();
            }

            var html = '<div class="dialog-title" style="color:#1D6F42;">📊 Xuất Dữ Liệu Ra File Excel (.xlsx)</div>';
            html += '<div class="form-group">';
            html += '  <label>Chọn phạm vi dữ liệu muốn xuất:</label>';
            html += '  <select id="selExcelScope" class="form-input">';
            html += '    <option value="ALL">Toàn bộ Sổ Cân Lúa (' + db.tickets.length + ' phiếu cân)</option>';
            db.groups.forEach(function (g) {
                var gst = core.calcGroupStats(g.id);
                html += '    <option value="' + g.id + '">Nhóm: ' + core.escapeHtml(g.name) + ' (' + gst.ticketCount + ' phiếu - ' + core.fmtKgWithComma(gst.totalKg, 1) + ' kg)</option>';
            });
            html += '  </select>';
            html += '</div>';
            html += '<div style="font-size:12.5px;color:#2E7D32;background:#F1F8E9;border:1px solid #C5E1A5;border-radius:8px;padding:9px;margin-bottom:12px;">';
            html += '  ✔ Định dạng chuẩn Microsoft Excel (<b>.xlsx</b>) hỗ trợ đầy đủ tiếng Việt, bảng tổng hợp mùa vụ và chi tiết từng bảng mã cân 25 bao.';
            html += '</div>';
            html += '<div style="display:flex;flex-direction:column;gap:8px;">';
            html += '  <button class="btn-save" style="background:#1D6F42;width:100%;" onclick="App.doExportScopeExcel(\'save\')">📥 Lưu vào thư mục Tải về (Download)</button>';
            html += '  <button class="btn-save" style="background:#1580D8;width:100%;" onclick="App.doExportScopeExcel(\'share\')">📤 Xuất & Chia sẻ qua Zalo / Messenger</button>';
            html += '  <button class="btn-save" style="background:#00796B;width:100%;" onclick="App.doExportScopeExcel(\'open\')">📂 Xuất & Mở xem ngay trên Excel</button>';
            html += '</div>';
            html += '<div class="dialog-actions"><button class="btn-cancel" onclick="App.closeDialog()">Đóng</button></div>';
            core.showCustomDialog(html);
        }

        window.App.openExportTicketExcelModal = openExportTicketExcelModal;
        window.App.openExportGroupExcelModal = openExportGroupExcelModal;
        window.App.openExportAllExcelModal = openExportAllExcelModal;
        window.App.doExportCurrentTicketExcel = function (actionMode) {
            var ticket = core.getTicketById(core.getCurrentTicketId());
            if (!ticket) return;
            var wb = buildTicketWorkbook(ticket);
            executeExcelExport(wb, actionMode);
        };
        window.App.doExportGroupExcel = function (grpId, actionMode) {
            var wb = buildGroupOrAllWorkbook(grpId);
            executeExcelExport(wb, actionMode);
        };
        window.App.doExportScopeExcel = function (actionMode) {
            var sel = document.getElementById("selExcelScope");
            var scope = sel ? sel.value : "ALL";
            var wb = buildGroupOrAllWorkbook(scope === "ALL" ? null : scope);
            executeExcelExport(wb, actionMode);
        };
        window.App.reActionLastExcel = function (actionMode) {
            if (!_lastExportedWorkbook) return;
            executeExcelExport(_lastExportedWorkbook, actionMode);
        };

        // ==================== 6. LỚP BẢO MẬT APK KHI CÀI TRÊN MÁY KHÁC ====================
        var WEB_SEC_STORAGE_KEY = "SOCANLUA_WEB_SEC_V2";
        var SALT_PREFIX_JS = "SCL2_SALT_2026::";
        var DEFAULT_PWD_HASH_JS = "8c0ba590c5a43d2985c1144f2171aed619e0be508d5086ed5fa4b6eca399cecc";
        var _webSessionUnlocked = false;
        var _lockoutTimerId = null;

        // Thuật toán SHA-256 thuần JS (dùng khi chạy thử trên trình duyệt, không lưu mật khẩu dạng rõ)
        function sha256PureJs(ascii) {
            function rightRotate(value, amount) {
                return (value >>> amount) | (value << (32 - amount));
            }
            var mathPow = Math.pow;
            var maxWord = mathPow(2, 32);
            var lengthProperty = "length";
            var i, j;
            var result = "";
            var words = [];
            var asciiBitLength = ascii[lengthProperty] * 8;
            var hash = sha256PureJs.h = sha256PureJs.h || [];
            var k = sha256PureJs.k = sha256PureJs.k || [];
            var primeCounter = k[lengthProperty];
            var isComposite = {};
            for (var candidate = 2; primeCounter < 64; candidate++) {
                if (!isComposite[candidate]) {
                    for (i = 0; i < 313; i += candidate) {
                        isComposite[i] = candidate;
                    }
                    hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
                    k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
                }
            }
            ascii += "\x80";
            while ((ascii[lengthProperty] % 64) - 56) ascii += "\x00";
            for (i = 0; i < ascii[lengthProperty]; i++) {
                j = ascii.charCodeAt(i);
                if (j >> 8) return "";
                words[i >> 2] |= j << ((3 - (i % 4)) * 8);
            }
            words[words[lengthProperty]] = (asciiBitLength / maxWord) | 0;
            words[words[lengthProperty]] = asciiBitLength;
            var wHash = hash.slice(0);
            for (j = 0; j < words[lengthProperty];) {
                var w = words.slice(j, (j += 16));
                var oldHash = wHash.slice(0);
                for (i = 0; i < 64; i++) {
                    var i2 = i + j;
                    var w15 = w[i - 15], w2 = w[i - 2];
                    var a = wHash[0], e = wHash[4];
                    var temp1 = wHash[7]
                        + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
                        + ((e & wHash[5]) ^ (~e & wHash[6]))
                        + k[i]
                        + (w[i] = (i < 16) ? w[i] : (
                            w[i - 16]
                            + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
                            + w[i - 7]
                            + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
                        ) | 0);
                    var temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
                        + ((a & wHash[1]) ^ (a & wHash[2]) ^ (wHash[1] & wHash[2]));
                    wHash = [(temp1 + temp2) | 0].concat(wHash);
                    wHash[4] = (wHash[4] + temp1) | 0;
                    wHash.pop();
                }
                for (i = 0; i < 8; i++) {
                    wHash[i] = (wHash[i] + oldHash[i]) | 0;
                }
            }
            for (i = 0; i < 8; i++) {
                for (j = 3; j + 1; j--) {
                    var b = (wHash[i] >> (j * 8)) & 255;
                    result += ((b < 16) ? 0 : "") + b.toString(16);
                }
            }
            return result;
        }

        function utf8ToBinaryStr(str) {
            return unescape(encodeURIComponent(String(str == null ? "" : str)));
        }

        function hashWithSaltJs(plainText) {
            return sha256PureJs(utf8ToBinaryStr(SALT_PREFIX_JS + String(plainText == null ? "" : plainText)));
        }

        function getSecurityState() {
            if (window.AndroidBridge && typeof window.AndroidBridge.getSecurityStateJson === "function") {
                try {
                    return JSON.parse(window.AndroidBridge.getSecurityStateJson());
                } catch (e) {}
            }
            // Fallback khi chạy trên trình duyệt
            var saved = {};
            try {
                saved = JSON.parse(localStorage.getItem(WEB_SEC_STORAGE_KEY) || "{}");
            } catch (e) {}
            var activeHash = saved.customPwdHash || DEFAULT_PWD_HASH_JS;
            var expectedToken = sha256PureJs(utf8ToBinaryStr(SALT_PREFIX_JS + "WEB_BIND::" + navigator.userAgent + "::" + activeHash));
            var deviceActivated = (saved.activatedToken === expectedToken);
            var lockEveryLaunch = !!saved.lockEveryLaunch;
            var now = Date.now();
            var lockoutUntil = Number(saved.lockoutUntil) || 0;
            var remSec = lockoutUntil > now ? Math.ceil((lockoutUntil - now) / 1000) : 0;
            return {
                unlocked: (_webSessionUnlocked || !lockEveryLaunch) && deviceActivated,
                deviceActivated: deviceActivated,
                lockEveryLaunch: lockEveryLaunch,
                deviceModel: "Samsung Galaxy S24 FE",
                deviceCode: "SCL-S24F-2026",
                failedAttempts: Number(saved.failedAttempts) || 0,
                lockoutRemainingSec: remSec
            };
        }

        function ensureSecurityOverlayElement() {
            var el = document.getElementById("securityGateOverlay");
            if (!el) {
                el = document.createElement("div");
                el.id = "securityGateOverlay";
                el.className = "security-gate-overlay";
                document.body.appendChild(el);
            }
            return el;
        }

        function renderSecurityGateIfNeeded() {
            clearInterval(_lockoutTimerId);
            var st = getSecurityState();
            var overlay = ensureSecurityOverlayElement();
            if (st.unlocked) {
                overlay.style.display = "none";
                overlay.innerHTML = "";
                return false;
            }

            overlay.style.display = "flex";
            var isLockedOut = st.lockoutRemainingSec > 0;

            var html = '<div class="security-gate-card">';
            html += '  <div class="sec-shield-badge">';
            html += '    <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.1"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><rect x="9" y="10" width="6" height="5" rx="1"/><path d="M10 10V8a2 2 0 1 1 4 0v2"/></svg>';
            html += '  </div>';
            html += '  <div class="sec-gate-title">BẢO MẬT SỔ CÂN LÚA 2.0</div>';
            html += '  <div class="sec-gate-subtitle">Ứng dụng được bảo vệ bản quyền. Vui lòng nhập <b>Mật khẩu bảo mật</b> để mở khóa và kích hoạt trên thiết bị này.</div>';

            html += '  <div class="sec-device-info-box">';
            html += '    <div class="sec-device-row"><span>📱 Thiết bị:</span><b>' + core.escapeHtml(st.deviceModel || "Thiết bị Android") + '</b></div>';
            html += '    <div class="sec-device-row"><span>🔑 Mã định danh:</span><b style="color:#1580D8;">' + core.escapeHtml(st.deviceCode || "SCL-S24FE") + '</b></div>';
            html += '    <div class="sec-device-row"><span>🛡️ Trạng thái:</span><b style="color:#E53935;">' + (st.deviceActivated ? "Đang khóa bảo mật" : "Máy mới - Chưa kích hoạt") + '</b></div>';
            html += '  </div>';

            html += '  <div class="sec-pwd-input-wrap">';
            html += '    <input id="inpSecGatePassword" type="password" class="sec-pwd-input" placeholder="Nhập mật khẩu bảo mật..." autocomplete="off" onkeydown="if(event.key===\'Enter\'){App.submitSecurityGatePassword();}" ' + (isLockedOut ? 'disabled' : '') + ' />';
            html += '    <button type="button" class="sec-pwd-toggle-btn" onclick="App.toggleSecPwdVisibility(\'inpSecGatePassword\')" title="Hiện / Ẩn mật khẩu">👁️</button>';
            html += '  </div>';

            html += '  <div id="secGateErrorMsg" class="sec-gate-error" style="' + (isLockedOut || st.failedAttempts > 0 ? 'display:block;' : 'display:none;') + '">';
            if (isLockedOut) {
                html += '⛔ Nhập sai quá 5 lần! Tạm khóa trong <b id="secLockoutCountdown">' + st.lockoutRemainingSec + '</b> giây.';
            } else if (st.failedAttempts > 0) {
                html += '⚠️ Mật khẩu không chính xác! (Đã thử sai ' + st.failedAttempts + '/5 lần)';
            }
            html += '  </div>';

            html += '  <button class="sec-unlock-btn" onclick="App.submitSecurityGatePassword()" ' + (isLockedOut ? 'disabled style="opacity:0.6;"' : '') + '>';
            html += '    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>';
            html += '    <span>XÁC NHẬN & MỞ KHÓA</span>';
            html += '  </button>';
            html += '</div>';

            overlay.innerHTML = html;

            if (isLockedOut) {
                var rem = st.lockoutRemainingSec;
                _lockoutTimerId = setInterval(function () {
                    rem--;
                    var cntEl = document.getElementById("secLockoutCountdown");
                    if (cntEl) cntEl.textContent = String(Math.max(0, rem));
                    if (rem <= 0) {
                        clearInterval(_lockoutTimerId);
                        renderSecurityGateIfNeeded();
                    }
                }, 1000);
            } else {
                setTimeout(function () {
                    var inp = document.getElementById("inpSecGatePassword");
                    if (inp) inp.focus();
                }, 80);
            }
            return true;
        }

        function submitSecurityGatePassword() {
            var inp = document.getElementById("inpSecGatePassword");
            var errEl = document.getElementById("secGateErrorMsg");
            if (!inp) return;
            var val = inp.value || "";
            if (!val) {
                if (errEl) {
                    errEl.style.display = "block";
                    errEl.innerHTML = "⚠️ Vui lòng nhập mật khẩu bảo mật!";
                }
                return;
            }

            if (window.AndroidBridge && typeof window.AndroidBridge.verifySecurityPassword === "function") {
                var res = window.AndroidBridge.verifySecurityPassword(val);
                if (res === "OK") {
                    renderSecurityGateIfNeeded();
                    core.renderHomeScreen();
                    core.showToast("✅ Đã mở khóa & kích hoạt bảo mật trên thiết bị này!");
                    return;
                }
                renderSecurityGateIfNeeded();
                return;
            }

            // Fallback xác thực SHA-256 trên trình duyệt
            var saved = {};
            try {
                saved = JSON.parse(localStorage.getItem(WEB_SEC_STORAGE_KEY) || "{}");
            } catch (e) {}
            var now = Date.now();
            if (saved.lockoutUntil && saved.lockoutUntil > now) {
                renderSecurityGateIfNeeded();
                return;
            }
            var activeHash = saved.customPwdHash || DEFAULT_PWD_HASH_JS;
            var candHash = hashWithSaltJs(val);
            if (candHash.toLowerCase() === activeHash.toLowerCase()) {
                saved.activatedToken = sha256PureJs(utf8ToBinaryStr(SALT_PREFIX_JS + "WEB_BIND::" + navigator.userAgent + "::" + activeHash));
                saved.failedAttempts = 0;
                saved.lockoutUntil = 0;
                localStorage.setItem(WEB_SEC_STORAGE_KEY, JSON.stringify(saved));
                _webSessionUnlocked = true;
                renderSecurityGateIfNeeded();
                core.renderHomeScreen();
                core.showToast("✅ Đã mở khóa & kích hoạt bảo mật thành công!");
            } else {
                saved.failedAttempts = (Number(saved.failedAttempts) || 0) + 1;
                if (saved.failedAttempts >= 5) {
                    saved.lockoutUntil = now + 60000;
                }
                localStorage.setItem(WEB_SEC_STORAGE_KEY, JSON.stringify(saved));
                renderSecurityGateIfNeeded();
            }
        }

        function openSecuritySettingsModal() {
            core.haptic(15);
            var st = getSecurityState();
            var html = '<div class="dialog-title" style="color:#094679;display:flex;align-items:center;gap:8px;">';
            html += '  <span>🔐 Bảo Mật APK & Thiết Bị</span>';
            html += '</div>';

            html += '<div style="font-size:13px;color:#37474F;background:#F4F7FA;border:1px solid #CFD8DC;border-radius:8px;padding:10px;margin-bottom:12px;">';
            html += '  <div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>📱 Thiết bị:</span><b>' + core.escapeHtml(st.deviceModel) + '</b></div>';
            html += '  <div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>🔑 Mã máy:</span><b style="color:#1580D8;">' + core.escapeHtml(st.deviceCode) + '</b></div>';
            html += '  <div style="display:flex;justify-content:space-between;"><span>🛡️ Bản quyền:</span><b style="color:#2E7D32;">Đã kích hoạt hợp lệ ✓</b></div>';
            html += '</div>';

            html += '<label style="display:flex;align-items:center;gap:8px;font-size:14px;color:#263238;margin-bottom:14px;padding:8px 10px;background:#E3F2FD;border-radius:8px;cursor:pointer;">';
            html += '  <input type="checkbox" style="width:18px;height:18px;accent-color:#1580D8;" ' + (st.lockEveryLaunch ? 'checked' : '') + ' onchange="App.toggleLockEveryLaunch(this.checked)" />';
            html += '  <span>Yêu cầu nhập mật khẩu mỗi lần mở ứng dụng</span>';
            html += '</label>';

            html += '<div style="border-top:1px solid #ECEFF1;padding-top:10px;margin-bottom:12px;">';
            html += '  <div style="font-size:14px;font-weight:700;color:#094679;margin-bottom:8px;">Đổi mật khẩu mở khóa APK:</div>';
            html += '  <div class="form-group" style="margin-bottom:8px;">';
            html += '    <input id="inpOldSecPwd" type="password" class="form-input" placeholder="Nhập mật khẩu hiện tại..." />';
            html += '  </div>';
            html += '  <div class="form-group" style="margin-bottom:8px;">';
            html += '    <input id="inpNewSecPwd" type="password" class="form-input" placeholder="Nhập mật khẩu mới (tối thiểu 4 ký tự)..." />';
            html += '  </div>';
            html += '  <div class="form-group" style="margin-bottom:8px;">';
            html += '    <input id="inpConfirmSecPwd" type="password" class="form-input" placeholder="Nhập lại mật khẩu mới..." />';
            html += '  </div>';
            html += '  <button class="btn-save" style="width:100%;background:#1580D8;" onclick="App.saveChangedSecurityPassword()">💾 Lưu mật khẩu mới</button>';
            html += '</div>';

            html += '<div style="display:flex;gap:8px;margin-top:8px;">';
            html += '  <button class="btn-save" style="flex:1;background:#E53935;" onclick="App.lockAppImmediately()">🔒 Khóa ứng dụng ngay</button>';
            html += '  <button class="btn-cancel" onclick="App.closeDialog()">Đóng</button>';
            html += '</div>';

            core.showCustomDialog(html);
        }

        window.App.submitSecurityGatePassword = submitSecurityGatePassword;
        window.App.toggleSecPwdVisibility = function (inputId) {
            var inp = document.getElementById(inputId);
            if (!inp) return;
            inp.type = (inp.type === "password") ? "text" : "password";
        };
        window.App.openSecuritySettingsModal = openSecuritySettingsModal;
        window.App.toggleLockEveryLaunch = function (checked) {
            if (window.AndroidBridge && typeof window.AndroidBridge.setLockEveryLaunch === "function") {
                window.AndroidBridge.setLockEveryLaunch(!!checked);
            } else {
                var saved = {};
                try { saved = JSON.parse(localStorage.getItem(WEB_SEC_STORAGE_KEY) || "{}"); } catch (e) {}
                saved.lockEveryLaunch = !!checked;
                localStorage.setItem(WEB_SEC_STORAGE_KEY, JSON.stringify(saved));
            }
            core.showToast(checked ? "Đã bật: Hỏi mật khẩu mỗi lần mở ứng dụng" : "Chỉ hỏi mật khẩu khi cài lần đầu trên máy mới");
        };
        window.App.saveChangedSecurityPassword = function () {
            var oldInp = document.getElementById("inpOldSecPwd");
            var newInp = document.getElementById("inpNewSecPwd");
            var cfmInp = document.getElementById("inpConfirmSecPwd");
            var oldVal = oldInp ? oldInp.value : "";
            var newVal = newInp ? newInp.value : "";
            var cfmVal = cfmInp ? cfmInp.value : "";

            if (!oldVal) {
                core.showToast("Vui lòng nhập mật khẩu hiện tại!");
                return;
            }
            if (!newVal || newVal.length < 4) {
                core.showToast("Mật khẩu mới phải có ít nhất 4 ký tự!");
                return;
            }
            if (newVal !== cfmVal) {
                core.showToast("Mật khẩu mới nhập lại không khớp!");
                return;
            }

            if (window.AndroidBridge && typeof window.AndroidBridge.changeSecurityPassword === "function") {
                var res = window.AndroidBridge.changeSecurityPassword(oldVal, newVal);
                if (res === "OK") {
                    core.closeDialog();
                    core.showToast("✅ Đã đổi mật khẩu bảo mật thành công!");
                } else if (res === "ERR_OLD_WRONG") {
                    core.showToast("❌ Mật khẩu hiện tại không đúng!");
                } else {
                    core.showToast("Lỗi: " + res);
                }
                return;
            }

            // Fallback trên trình duyệt
            var saved = {};
            try { saved = JSON.parse(localStorage.getItem(WEB_SEC_STORAGE_KEY) || "{}"); } catch (e) {}
            var activeHash = saved.customPwdHash || DEFAULT_PWD_HASH_JS;
            if (hashWithSaltJs(oldVal).toLowerCase() !== activeHash.toLowerCase()) {
                core.showToast("❌ Mật khẩu hiện tại không đúng!");
                return;
            }
            var newHash = hashWithSaltJs(newVal);
            saved.customPwdHash = newHash;
            saved.activatedToken = sha256PureJs(utf8ToBinaryStr(SALT_PREFIX_JS + "WEB_BIND::" + navigator.userAgent + "::" + newHash));
            localStorage.setItem(WEB_SEC_STORAGE_KEY, JSON.stringify(saved));
            core.closeDialog();
            core.showToast("✅ Đã đổi mật khẩu bảo mật thành công!");
        };
        window.App.lockAppImmediately = function () {
            core.closeDialog();
            if (window.AndroidBridge && typeof window.AndroidBridge.lockDeviceNow === "function") {
                window.AndroidBridge.lockDeviceNow(true);
            } else {
                var saved = {};
                try { saved = JSON.parse(localStorage.getItem(WEB_SEC_STORAGE_KEY) || "{}"); } catch (e) {}
                delete saved.activatedToken;
                localStorage.setItem(WEB_SEC_STORAGE_KEY, JSON.stringify(saved));
                _webSessionUnlocked = false;
            }
            renderSecurityGateIfNeeded();
        };

        // Kích hoạt kiểm tra cổng bảo mật ngay khi khởi chạy ứng dụng
        renderSecurityGateIfNeeded();

        // Cập nhật nút Back cứng của Samsung Galaxy S24 FE cho cả màn hình create & weighing
        var origBack = window.handleAndroidBack;
        window.handleAndroidBack = function () {
            if (!getSecurityState().unlocked) {
                return "EXIT";
            }
            var dlg = document.getElementById("dialogModal");
            if (dlg && dlg.classList.contains("show")) {
                core.closeDialog();
                return "HANDLED";
            }
            if (weighingMenuOpen) {
                weighingMenuOpen = null;
                renderWeighingScreen(false);
                return "HANDLED";
            }
            if (window._fabMenuOpen) {
                window._fabMenuOpen = false;
                core.renderHomeScreen();
                return "HANDLED";
            }
            var scr = core.getScreen();
            if (scr === "weighing") {
                window.App.finishWeighingToDetail();
                return "HANDLED";
            }
            if (scr === "create") {
                core.renderHomeScreen();
                return "HANDLED";
            }
            return origBack ? origBack() : "EXIT";
        };
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", attachVideoFeatures);
    } else {
        attachVideoFeatures();
    }
})();
