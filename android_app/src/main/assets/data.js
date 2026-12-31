// Khởi tạo dữ liệu mẫu chuẩn xác 100% theo hình ảnh dự án Sổ Cân Lúa 2.0
(function () {
    // Hàm sinh mảng các bao sao cho tổng bằng đúng targetSum (làm tròn 1 chữ số thập phân)
    function generateBagsWithExactSum(count, targetSum, seed) {
        if (count <= 0) return [];
        var bags = [];
        var targetTenths = Math.round(targetSum * 10);
        var avgTenths = Math.floor(targetTenths / count);
        var currentSumTenths = 0;

        for (var i = 0; i < count; i++) {
            // Tạo dao động tự nhiên quanh mức trung bình (ví dụ ~62.0 - 66.0 kg)
            var pseudo = ((i * 37 + seed * 13) % 9) - 4; // -4..+4
            var valTenths = avgTenths + pseudo * 2;
            if (valTenths < 300) valTenths = avgTenths;
            bags.push(valTenths);
            currentSumTenths += valTenths;
        }

        // Điều chỉnh phần dư vào các bao để tổng khớp tuyệt đối 100%
        var diff = targetTenths - currentSumTenths;
        var idx = 0;
        while (diff !== 0 && idx < count * 20) {
            var pos = idx % count;
            var step = diff > 0 ? (diff >= 2 ? 2 : 1) : (diff <= -2 ? -2 : -1);
            if (bags[pos] + step >= 300 && bags[pos] + step <= 850) {
                bags[pos] += step;
                diff -= step;
            }
            idx++;
        }
        if (diff !== 0) {
            bags[count - 1] += diff;
        }
        return bags.map(function (t) { return Number((t / 10).toFixed(1)); });
    }

    // 50 bao đầu tiên của phiếu 2026V2BE (khớp chính xác từng ô theo Screenshot 3 & 4)
    var bags2026V2BE_first50 = [
        // Bảng 1 (1 - 25): Tổng = 1582.4
        // Cột 5 (324.6)
        64.6, 67.0, 62.4, 66.0, 64.6,
        // Cột 10 (290.6)
        64.0, 64.6, 66.0, 61.0, 35.0,
        // Cột 15 (322.6)
        65.0, 65.0, 65.0, 64.0, 63.6,
        // Cột 20 (323.6)
        65.4, 63.0, 65.0, 65.0, 65.2,
        // Cột 25 (321.0)
        64.0, 63.0, 67.0, 63.0, 64.0,

        // Bảng 2 (26 - 50): Tổng = 1597.8
        // Cột 30 (321.2)
        63.6, 61.0, 65.0, 63.6, 68.0,
        // Cột 35 (322.6)
        63.0, 66.6, 63.0, 66.0, 64.0,
        // Cột 40 (321.0)
        65.0, 63.0, 65.0, 64.0, 64.0,
        // Cột 45 (318.0)
        65.0, 63.0, 62.0, 65.0, 63.0,
        // Cột 50 (315.0)
        64.0, 65.0, 61.0, 63.0, 62.0
    ];

    // 257 bao còn lại của 2026V2BE (Tổng = 19311.8 - 1582.4 - 1597.8 = 16131.6)
    var bags2026V2BE_rest = generateBagsWithExactSum(257, 16131.6, 2026);
    var bags2026V2BE = bags2026V2BE_first50.concat(bags2026V2BE_rest);

    window.DEFAULT_SOCANLUA_DB = {
        version: 2,
        viewMode: "cards", // "cards" (Screenshot 1) hoặc "list" (Screenshot 5)
        sortOrder: "default",
        groups: [
            {
                id: "grp_default",
                name: "NHÓM MẶC ĐỊNH",
                phone: "",
                collapsed: false
            },
            {
                id: "grp_2026",
                name: "2026",
                phone: "",
                collapsed: false
            },
            {
                id: "grp_2025",
                name: "2025",
                phone: "",
                collapsed: false
            }
        ],
        tickets: [
            // 1. NHÓM MẶC ĐỊNH: Phiếu "Bệ" (2026-04-18) -> 378 bao, 24,441.0 kg, 149,090,100 đ
            {
                id: "t_be_2026",
                groupId: "grp_default",
                name: "Bệ",
                productType: "Lúa",
                date: "2026-04-18",
                time: "08:30",
                tareKg: 0.0,
                tareMode: "direct",
                tareRate: 0,
                deductionKg: 0.0,
                pricePerKg: 6100,
                deposit: 0,
                paid: 0,
                area: 0,
                areaUnit: "ĐVT",
                note: "",
                rowsPerCol: 5,
                colsPerTable: 5,
                decimals: 1,
                bags: generateBagsWithExactSum(378, 24441.0, 101)
            },
            // 2. Nhóm 2026: Phiếu "2026v2hangco" (2026-08-27) -> 264 bao, 16,786.8 kg, trừ bì 26.4, giá 6,500 -> 108,942,600 đ
            {
                id: "t_2026v2hangco",
                groupId: "grp_2026",
                name: "2026v2hangco",
                productType: "Lúa",
                date: "2026-08-27",
                time: "07:45",
                tareKg: 26.4,
                tareMode: "direct",
                tareRate: 10,
                deductionKg: 0.0,
                pricePerKg: 6500,
                deposit: 0,
                paid: 0,
                area: 0,
                areaUnit: "ĐVT",
                note: "",
                rowsPerCol: 5,
                colsPerTable: 5,
                decimals: 1,
                bags: generateBagsWithExactSum(264, 16786.8, 202)
            },
            // 3. Nhóm 2026: Phiếu "2026v2BE" (2026-08-27 09:08) -> 307 bao, 19,311.8 kg, khấu hao 31.0, giá 6,500 -> 125,325,200 đ
            {
                id: "t_2026v2BE",
                groupId: "grp_2026",
                name: "2026v2BE",
                productType: "Lúa",
                date: "2026-08-27",
                time: "09:08",
                tareKg: 0.0,
                tareMode: "direct",
                tareRate: 0,
                deductionKg: 31.0,
                pricePerKg: 6500,
                deposit: 0,
                paid: 0,
                area: 0,
                areaUnit: "ĐVT",
                note: "",
                rowsPerCol: 5,
                colsPerTable: 5,
                decimals: 1,
                bags: bags2026V2BE
            },
            // 4. Nhóm 2025: Ngày 2025-07-30: "Niên" (268,002,000 đ) & "Nien2" (43,260,000 đ) -> Tổng ngày = 311,262,000 Đ
            {
                id: "t_nien_2025",
                groupId: "grp_2025",
                name: "Niên",
                productType: "Lúa",
                date: "2025-07-30",
                time: "10:15",
                tareKg: 0.0,
                tareMode: "direct",
                tareRate: 0,
                deductionKg: 0.0,
                pricePerKg: 6000,
                deposit: 0,
                paid: 0,
                area: 0,
                areaUnit: "ĐVT",
                note: "",
                rowsPerCol: 5,
                colsPerTable: 5,
                decimals: 1,
                bags: generateBagsWithExactSum(700, 44667.0, 301)
            },
            {
                id: "t_nien2_2025",
                groupId: "grp_2025",
                name: "Nien2",
                productType: "Lúa",
                date: "2025-07-30",
                time: "14:20",
                tareKg: 0.0,
                tareMode: "direct",
                tareRate: 0,
                deductionKg: 0.0,
                pricePerKg: 6000,
                deposit: 0,
                paid: 0,
                area: 0,
                areaUnit: "ĐVT",
                note: "",
                rowsPerCol: 5,
                colsPerTable: 5,
                decimals: 1,
                bags: generateBagsWithExactSum(112, 7210.0, 302)
            },
            // 5. Nhóm 2025: Ngày 2025-08-07: "2025_vu2" (129,381,900 đ)
            {
                id: "t_2025_vu2",
                groupId: "grp_2025",
                name: "2025_vu2",
                productType: "Lúa",
                date: "2025-08-07",
                time: "11:00",
                tareKg: 0.0,
                tareMode: "direct",
                tareRate: 0,
                deductionKg: 0.0,
                pricePerKg: 6300,
                deposit: 0,
                paid: 0,
                area: 0,
                areaUnit: "ĐVT",
                note: "",
                rowsPerCol: 5,
                colsPerTable: 5,
                decimals: 1,
                bags: generateBagsWithExactSum(320, 20536.8, 303)
            },
            // 6. Nhóm 2025: Ngày 2025-12-07: "2025_vu3" (116,747,400 đ)
            {
                id: "t_2025_vu3",
                groupId: "grp_2025",
                name: "2025_vu3",
                productType: "Lúa",
                date: "2025-12-07",
                time: "15:30",
                tareKg: 0.0,
                tareMode: "direct",
                tareRate: 0,
                deductionKg: 0.0,
                pricePerKg: 6600,
                deposit: 0,
                paid: 0,
                area: 0,
                areaUnit: "ĐVT",
                note: "",
                rowsPerCol: 5,
                colsPerTable: 5,
                decimals: 1,
                bags: generateBagsWithExactSum(276, 17689.0, 304)
            }
        ]
    };

    // Hàm đọc số tiền sang chữ tiếng Việt (để hiển thị & đọc giọng nói khi bấm icon loa Thành tiền)
    window.readMoneyVietnamese = function (amount) {
        amount = Math.round(Math.abs(Number(amount) || 0));
        if (amount === 0) return "Không đồng";
        var digits = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];
        function readTriple(n, showZeroHundred) {
            var tram = Math.floor(n / 100);
            var chuc = Math.floor((n % 100) / 10);
            var donvi = n % 10;
            var res = "";
            if (tram > 0 || showZeroHundred) {
                res += digits[tram] + " trăm ";
            }
            if (chuc > 1) {
                res += digits[chuc] + " mươi ";
                if (donvi === 1) res += "mốt ";
                else if (donvi === 5) res += "lăm ";
                else if (donvi > 0) res += digits[donvi] + " ";
            } else if (chuc === 1) {
                res += "mười ";
                if (donvi === 5) res += "lăm ";
                else if (donvi > 0) res += digits[donvi] + " ";
            } else if (chuc === 0 && donvi > 0) {
                if (tram > 0 || showZeroHundred) res += "lẻ ";
                res += digits[donvi] + " ";
            }
            return res.trim();
        }

        var units = ["", "nghìn", "triệu", "tỷ", "nghìn tỷ"];
        var parts = [];
        var temp = amount;
        while (temp > 0) {
            parts.push(temp % 1000);
            temp = Math.floor(temp / 1000);
        }
        var str = "";
        for (var i = parts.length - 1; i >= 0; i--) {
            if (parts[i] > 0) {
                var showZero = (i < parts.length - 1);
                str += readTriple(parts[i], showZero) + " " + units[i] + " ";
            }
        }
        str = str.replace(/\s+/g, " ").trim() + " đồng";
        return str.charAt(0).toUpperCase() + str.slice(1);
    };
})();
