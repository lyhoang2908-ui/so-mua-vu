// Module Quản Lý Mùa Vụ & Sổ Tay Canh Tác Lúa (Chi phí, Làm đất, Giống, Phân bón, Thuốc BVTV)
(function () {
    var SEASON_STORAGE_KEY = "SOCANLUA_SEASON_DATA_V1";
    var seasonDb = null;
    var activeTab = "overview"; // "overview" | "expenses" | "land" | "seeds" | "fertilizer" | "pesticide"
    var selectedGroupId = "ALL";
    var expenseCategoryFilter = "ALL"; // "ALL" | "land" | "seeds" | "fertilizer" | "pesticide" | "other"

    // Dữ liệu mặc định thực tế canh tác lúa ĐBSCL (tính trên mẫu 10 Công tầm lớn = 13.000 m2)
    var DEFAULT_SEASON_DATA = {
        metaByGroup: {
            "grp_2026": {
                areaCong: 10,
                areaUnitName: "Công tầm lớn (1.300m²)",
                sowingDate: "2026-05-15",
                riceVariety: "Đài Thơm 8",
                seedRatePerCong: 12,
                seedPricePerKg: 18500
            },
            "grp_default": {
                areaCong: 10,
                areaUnitName: "Công tầm lớn (1.300m²)",
                sowingDate: "2026-06-05",
                riceVariety: "OM18",
                seedRatePerCong: 12,
                seedPricePerKg: 18000
            }
        },
        landChecklist: {
            "step_1": true,
            "step_2": true,
            "step_3": true,
            "step_4": true,
            "step_5": true
        },
        expenses: [
            {
                id: "exp_1",
                groupId: "grp_2026",
                category: "land",
                stage: "Trước sạ 7 ngày",
                date: "2026-05-08",
                title: "Cày xới, trục trạc & trang phẳng mặt ruộng Laser",
                quantity: 10,
                unit: "Công",
                unitPrice: 280000,
                amount: 2800000,
                usageNote: "Xới sâu 12-15cm, đánh rãnh thoát phèn sâu 20cm quanh ruộng, trang phẳng mặt ruộng chống đọng vũng."
            },
            {
                id: "exp_2",
                groupId: "grp_2026",
                category: "land",
                stage: "Trước sạ 3 ngày",
                date: "2026-05-12",
                title: "Vôi nông nghiệp + Nấm Trichoderma xử lý rơm rạ",
                quantity: 10,
                unit: "Công",
                unitPrice: 75000,
                amount: 750000,
                usageNote: "Bón 25kg vôi/công + phun Trichoderma phân hủy gốc rạ, ngừa ngộ độc hữu cơ đầu vụ."
            },
            {
                id: "exp_3",
                groupId: "grp_2026",
                category: "seeds",
                stage: "Xuống giống (0 NSS)",
                date: "2026-05-15",
                title: "Giống lúa xác nhận Đài Thơm 8 (Sạ thưa 12 kg/công)",
                quantity: 120,
                unit: "Kg",
                unitPrice: 18500,
                amount: 2220000,
                usageNote: "Ngâm 24h (thay nước mỗi 8h), ủ ấm 36h nứt nanh u mắt cóc, trộn thuốc ngừa bọ trĩ trước khi sạ."
            },
            {
                id: "exp_4",
                groupId: "grp_2026",
                category: "pesticide",
                stage: "Sau sạ 2 - 4 ngày",
                date: "2026-05-18",
                title: "Thuốc trừ cỏ tiền nảy mầm (Pretilachlor) + Thuốc ốc bươu vàng",
                quantity: 10,
                unit: "Công",
                unitPrice: 95000,
                amount: 950000,
                usageNote: "Phun khi mặt ruộng đủ ẩm bùn nhão; giữ nước láng mặt 3-5 ngày sau phun để diệt cỏ lồng vực, đuôi phụng."
            },
            {
                id: "exp_5",
                groupId: "grp_2026",
                category: "fertilizer",
                stage: "Đợt 1 (8 NSS - Nhử rễ)",
                date: "2026-05-23",
                title: "Phân bón Đợt 1: Urea Phú Mỹ (50kg) + DAP Đình Vũ (30kg)",
                quantity: 80,
                unit: "Kg",
                unitPrice: 14500,
                amount: 1160000,
                usageNote: "Bón 5kg Urea + 3kg DAP / công. Giữ mực nước 3cm, rải khi lá lúa khô sương buổi sáng."
            },
            {
                id: "exp_6",
                groupId: "grp_2026",
                category: "fertilizer",
                stage: "Đợt 2 (20 NSS - Đẻ nhánh)",
                date: "2026-06-04",
                title: "Phân bón Đợt 2: Urea (60kg) + DAP (50kg) + NPK 16-16-8 (40kg)",
                quantity: 150,
                unit: "Kg",
                unitPrice: 15200,
                amount: 2280000,
                usageNote: "Thúc đẻ nhánh hữu hiệu tối đa. Đến 28 NSS rút nước phơi ruộng 5-7 ngày cho rễ ăn sâu, cứng cây."
            },
            {
                id: "exp_7",
                groupId: "grp_2026",
                category: "pesticide",
                stage: "Đẻ nhánh (25 NSS)",
                date: "2026-06-09",
                title: "Thuốc trừ Sâu cuốn lá nhỏ + Ngừa Đạo ôn lá (Tricyclazole)",
                quantity: 10,
                unit: "Bình 25L",
                unitPrice: 110000,
                amount: 1100000,
                usageNote: "Pha thuốc bột WP trước, thuốc nhũ dầu EC sau. Phun ướt đều tán lá chiều mát."
            },
            {
                id: "exp_8",
                groupId: "grp_2026",
                category: "fertilizer",
                stage: "Đợt 3 (42 NSS - Đón đòng)",
                date: "2026-06-26",
                title: "Phân Đón Đòng: Urea (40kg) + Kali Miểng KCl (50kg)",
                quantity: 90,
                unit: "Kg",
                unitPrice: 14000,
                amount: 1260000,
                usageNote: "Xé bẹ thấy tim đèn 1-2mm, lá lúa ngả vàng tranh -> Bón 4kg Urea + 5kg Kali/công giúp bông to, nhiều gié."
            },
            {
                id: "exp_9",
                groupId: "grp_2026",
                category: "pesticide",
                stage: "Trổ lẹt xẹt (60 NSS) & Trổ đều (68 NSS)",
                date: "2026-07-15",
                title: "Phun Drone: Đạo ôn cổ bông + Lem lép hạt + Rầy nâu + Siêu Kali",
                quantity: 2,
                unit: "Đợt phun",
                unitPrice: 1350000,
                amount: 2700000,
                usageNote: "Phun 2 cử quyết định ở giai đoạn trổ lẹt xẹt 5% và trổ đều 85% để giữ bộ lá đòng xanh, vô gạo chắc tới cậy."
            },
            {
                id: "exp_10",
                groupId: "grp_2026",
                category: "other",
                stage: "Thu hoạch (92 NSS)",
                date: "2026-08-27",
                title: "Thuê máy gặt đập liên hợp + Bơm tưới tiêu cả vụ",
                quantity: 10,
                unit: "Công",
                unitPrice: 360000,
                amount: 3600000,
                usageNote: "Cắt lúa khi chín vàng 85-90% bông, rút cạn nước ruộng trước cắt 10 ngày để máy gặt chạy không lún."
            }
        ]
    };

    // Thư viện giống lúa phổ biến ĐBSCL
    var RICE_VARIETIES_GUIDE = [
        {
            name: "Đài Thơm 8",
            days: "90 - 95 ngày (NSS)",
            yield: "900 - 1.100 kg / công (1.300m²)",
            seedRate: "10 - 13 kg/công",
            riceQuality: "Hạt thon dài, cơm dẻo mềm, thơm nhẹ, tỷ lệ gạo nguyên cao, rất dễ bán tươi tại ruộng.",
            strengths: "Thích nghi rộng cả Đông Xuân & Hè Thu, bông to, đóng hạt dày, tiềm năng năng suất rất cao.",
            caution: "Hơi nhiễm đạo ôn và rầy nâu trong vụ Đông Xuân thời tiết âm u; cần bón cân đối Đạm và chủ động phun ngừa đạo ôn cổ bông lúc trổ lẹt xẹt."
        },
        {
            name: "OM18",
            days: "92 - 97 ngày (NSS)",
            yield: "900 - 1.150 kg / công (1.300m²)",
            seedRate: "10 - 13 kg/công",
            riceQuality: "Gạo trong, hạt dài ~7mm, thơm, cơm mềm ngon đạt chuẩn xuất khẩu.",
            strengths: "Cứng cây, đẻ nhánh khỏe, chịu mặn nhẹ khá tốt (đến 2-3‰), bán được giá cao tương đương Đài Thơm 8.",
            caution: "Chú ý ngừa bệnh cháy bìa lá (vi khuẩn) vào mùa mưa (vụ Hè Thu) và bệnh lem lép hạt giai đoạn trổ."
        },
        {
            name: "OM5451",
            days: "88 - 93 ngày (NSS)",
            yield: "850 - 1.050 kg / công (1.300m²)",
            seedRate: "12 - 14 kg/công",
            riceQuality: "Gạo thon dài, hơi bạc bụng nhẹ, cơm mềm vừa, thương lái thu mua mạnh làm gạo xuất khẩu.",
            strengths: "Thời gian sinh trưởng ngắn, dễ canh tác, nhẹ phân, kháng đạo ôn và rầy nâu khá.",
            caution: "Không bón thừa phân Đạm ở đợt 2 và đợt 3 để tránh đổ ngã khi gặp mưa lớn cuối vụ."
        },
        {
            name: "ST24 / ST25 (Lúa thơm Sóc Trăng)",
            days: "98 - 105 ngày (NSS)",
            yield: "750 - 950 kg / công (1.300m²)",
            seedRate: "8 - 10 kg/công (Sạ thưa)",
            riceQuality: "Gạo thượng hạng hạt dài, trắng trong, thơm lá dứa đặc trưng, giá bán lúa tươi cao nhất thị trường.",
            strengths: "Thân cứng, chịu phèn mặn tốt, rất phù hợp vùng tôm - lúa hoặc đất ven biển.",
            caution: "Cần sạ thưa (8-10kg/công), giảm lượng phân Đạm (chỉ khoảng 70% so với lúa thường), tăng phân hữu cơ và Kali để gạo thơm đậm và không bị lốp đổ."
        },
        {
            name: "IR50404",
            days: "85 - 90 ngày (NSS)",
            yield: "900 - 1.100 kg / công (1.300m²)",
            seedRate: "13 - 15 kg/công",
            riceQuality: "Hạt bầu, hàm lượng Amylose cao, chuyên dùng làm bún, bánh phở và chế biến.",
            strengths: "Ngắn ngày nhất, dễ trồng, ít kén đất, trổ tập trung, vô gạo rất nhanh.",
            caution: "Nhiễm nặng đạo ôn và rầy nâu nên cần thăm đồng kỹ từ 20-45 NSS."
        },
        {
            name: "Jasmine 85 / RVT",
            days: "95 - 100 ngày (NSS)",
            yield: "850 - 1.000 kg / công (1.300m²)",
            seedRate: "11 - 13 kg/công",
            riceQuality: "Gạo thơm dẻo truyền thống, hạt bầu dài, cơm mềm ngọt khi để nguội.",
            strengths: "Thương hiệu gạo thơm quen thuộc, đầu ra ổn định.",
            caution: "Chú ý phòng trừ bệnh bạc lá vi khuẩn và khô vằn ở giai đoạn làm đòng - trổ."
        }
    ];

    // Quy trình 5 bước Làm đất chuẩn
    var LAND_PREP_STEPS = [
        {
            id: "step_1",
            stepNum: 1,
            timing: "Sau thu hoạch vụ trước (Trước sạ 12 - 15 ngày)",
            title: "Vệ sinh đồng ruộng & Phân hủy rơm rạ bằng Nấm Trichoderma",
            method: "• Không đốt đồng làm mất đạm và vi sinh vật có lợi. Nếu rơm rạ nhiều, nên cuốn rơm hoặc phun chế phẩm nấm đối kháng Trichoderma (1-2 kg/ha) kết hợp xới vùi khi đất đủ ẩm.\n• Giúp rơm rạ mục nhanh sau 7-10 ngày, triệt tiêu mầm bệnh khô vằn và ngăn chặn ngộ độc hữu cơ (phèn sắt/khí H₂S) làm thối rễ lúa non.",
            defaultCostPerCong: 45000
        },
        {
            id: "step_2",
            stepNum: 2,
            timing: "Trước sạ 8 - 10 ngày",
            title: "Cày ải / Xới đất sâu 12–15 cm & Ngâm nước nhử lúa cỏ",
            method: "• Xới đất độ sâu 12 - 15 cm để phá tầng đế cày, giúp rễ lúa ăn sâu.\n• Cho nước vào ngâm ruộng 3 - 5 ngày để hạt cỏ dại và lúa cỏ (lúa ma) nảy mầm lên trước, sau đó trục nhận chìm tiêu diệt triệt để trước khi sạ.",
            defaultCostPerCong: 150000
        },
        {
            id: "step_3",
            stepNum: 3,
            timing: "Trước trục lần cuối 2 - 3 ngày",
            title: "Bón lót Vôi nông nghiệp / Lân nung chảy hạ phèn, khử chua",
            method: "• Rải 20 - 30 kg Vôi (CaCO₃/CaO) hoặc 15 - 20 kg Lân Văn Điển trên mỗi Công (1.300m²), nhất là vùng đất phèn hoặc vụ Hè Thu nắng nóng.\n• Sau khi rải vôi nên tháo rửa nước phèn trên mặt ruộng trước khi trục trạc lần cuối.",
            defaultCostPerCong: 60000
        },
        {
            id: "step_4",
            stepNum: 4,
            timing: "Trước sạ 1 - 2 ngày",
            title: "Trục trạc & Trang phẳng mặt ruộng (Bàn trang / Máy Laser)",
            method: "• Mặt ruộng bằng phẳng chênh lệch không quá 2-3 cm giúp quản lý nước đồng đều: chỗ cao không bị khô nứt nảy cỏ, chỗ trũng không bị ngập chết giống.\n• Tiết kiệm 30% lượng nước bơm tưới, giảm 40% thuốc trừ cỏ và phân bón không bị trôi dồn về chỗ trũng.",
            defaultCostPerCong: 130000
        },
        {
            id: "step_5",
            stepNum: 5,
            timing: "Ngay sau khi trang mặt ruộng (Trước sạ)",
            title: "Đánh rãnh thoát nước sâu 20–25 cm quanh ruộng & chữ thập",
            method: "• Kéo đường nước (rãnh thoát phèn) rộng 20-25 cm, sâu 20 cm cách nhau 4-6 mét và chạy dọc bờ bao.\n• Giúp rút cạn nước nhanh khi sạ giống, rửa độc chất phèn và dễ dàng xiết nước phơi ruộng giữa vụ (28-35 NSS) chống đổ ngã.",
            defaultCostPerCong: 30000
        }
    ];

    // Quy trình 4 đợt bón phân chuẩn theo sinh lý cây lúa
    var FERTILIZER_STAGES = [
        {
            code: "dot_1",
            stage: "Đợt 1: 7 – 10 Ngày Sau Sạ (NSS)",
            title: "Bón thúc mầm – Nhử rễ & Đẻ nhánh sớm",
            formulaPerCong: { urea: 5, dap: 3, npk: 0, kali: 0 },
            waterRule: "Đưa nước vào ruộng láng mặt 2 - 3 cm trước khi rải phân, giữ nước 3-4 ngày để phân thấm đều vào đất.",
            howToUse: "• Công thức chuẩn / 1 Công (1.300m²): 4 – 5 kg Urea (Đạm) + 3 kg DAP.\n• Trộn thêm thuốc trừ cỏ hậu nảy mầm hoặc chất điều hòa sinh trưởng kích rễ (Humic) để cây lúa ra rễ trắng mạnh, đẻ chồi con ngay từ lá thứ 4.\n• Tuyệt đối rải khi lá lúa đã khô sương (sau 8h sáng hoặc chiều mát) để hạt phân không dính làm cháy lá non."
        },
        {
            code: "dot_2",
            stage: "Đợt 2: 18 – 22 Ngày Sau Sạ (NSS)",
            title: "Bón thúc đẻ nhánh rộ (Quyết định số bông hữu hiệu)",
            formulaPerCong: { urea: 6, dap: 5, npk: 4, kali: 0 },
            waterRule: "Giữ mực nước 3 - 5 cm khi bón. Đến giai đoạn 28 - 35 NSS: RÚT CẠN NƯỚC PHƠI RUỘNG 5 - 7 NGÀY (đến khi mặt đất nứt chân chim).",
            howToUse: "• Công thức chuẩn / 1 Công (1.300m²): 5 – 6 kg Urea + 4 – 5 kg DAP (hoặc thay bằng 8 – 10 kg NPK 16-16-8 / 20-20-15).\n• Chỗ lúa thưa, gò cao hoặc lá vàng nhạt thì rải dặm thêm; chỗ lúa quá xanh tốt, sạ dày thì giảm 30% lượng Urea.\n• Kỹ thuật vàng: Sau đợt phân này (từ 28 NSS), rút khô nước ruộng để khống chế chồi vô hiệu, ép bộ rễ ăn sâu xuống tầng đất cái giúp lúa đứng lá, cứng lóng gốc chống đổ ngã."
        },
        {
            code: "dot_3",
            stage: "Đợt 3: 40 – 45 Ngày Sau Sạ (NSS)",
            title: "Bón Đón Đòng ('Không lá xanh – Có đòng to')",
            formulaPerCong: { urea: 4, dap: 0, npk: 0, kali: 5 },
            waterRule: "Cho nước vào ruộng trở lại từ 5 - 7 cm trước khi bón đón đòng để nuôi đòng phát triển.",
            howToUse: "• Thời điểm chuẩn: Nhổ 5-10 dảnh lúa cái xé dọc thân thấy 'Tim đèn' (bông lúa non trắng mờ dài 1 – 2 mm, thắt eo đầu lá đòng) và màu lá lúa chuyển sang vàng tranh ('tranh hóa').\n• Công thức chuẩn / 1 Công (1.300m²): 3 – 4 kg Urea + 4 – 5 kg Kali Miểng (KCl 60%).\n• Nếu ruộng lúa lúc 40 NSS vẫn còn xanh đậm, lá rũ: KHÔNG bón Urea ngay, chỉ bón Kali trước và chờ 3-5 ngày cho lá ngả màu vàng chanh mới bón nhử nhẹ Urea."
        },
        {
            code: "dot_4",
            stage: "Đợt 4: Trước trổ (52–55 NSS) & Sau trổ đều (70 NSS)",
            title: "Nuôi đòng, Trổ thoát nhanh & Vô gạo chắc tới cậy",
            formulaPerCong: { urea: 0, dap: 0, npk: 2, kali: 2 },
            waterRule: "Giữ đủ nước suốt giai đoạn trổ - ngậm sữa. Rút cạn nước hoàn toàn trước khi thu hoạch 10 ngày.",
            howToUse: "• Chỉ bón dặm gốc (2kg NPK + 2kg Kali/công) nếu bộ lá đòng bị vàng sớm trên đất cát/đất gò.\n• Phun qua lá kết hợp trong cử thuốc trổ lẹt xẹt & trổ đều: Canxi-Bo (giúp phấn khỏe, thụ phấn tốt, giảm lép) + Kali hữu cơ / Siêu Kali K₂O (giúp vận chuyển tinh bột từ lá đòng vào hạt nhanh, hạt vàng sáng, nặng ký)."
        }
    ];

    // Phác đồ Thuốc BVTV theo 4 giai đoạn
    var PESTICIDE_GUIDE = [
        {
            stage: "Giai đoạn 1: Mạ (0 – 15 NSS)",
            pests: "Ốc bươu vàng, Cỏ dại (lồng vực, đuôi phụng, chác lác), Bọ trĩ (Bù lạch)",
            activeIngredients: "• Ốc bươu vàng: Niclosamide hoặc Metaldehyde (bả mồi).\n• Cỏ tiền nảy mầm (1-3 NSS): Pretilachlor + Chất an toàn Fenclorim.\n• Cỏ hậu nảy mầm sớm (7-12 NSS): Bispyribac-sodium, Cyhalofop-butyl, Quinclorac.\n• Bọ trĩ (Bù lạch): Imidacloprid, Thiamethoxam.",
            mixingAndUsage: "• Phun thuốc cỏ tiền nảy mầm khi mặt ruộng đủ ẩm bùn nhão (không để đọng vũng sâu làm chết mầm lúa).\n• Khi lúa 7-10 NSS bị bọ trĩ làm xoăn chóp lá: Đưa nước ngập 2/3 cây lúa trong 1-2 ngày kết hợp phun thuốc tiếp xúc & lưu dẫn và bón phân Đợt 1 để lúa bắt phân vượt qua nhanh."
        },
        {
            stage: "Giai đoạn 2: Đẻ nhánh (15 – 35 NSS)",
            pests: "Sâu cuốn lá nhỏ, Bệnh Đạo ôn lá (cháy lá), Muỗi hành (sâu năng)",
            activeIngredients: "• Sâu cuốn lá nhỏ: Chlorantraniliprole, Indoxacarb, Emamectin benzoate, Flubendiamide.\n• Đạo ôn lá (vết bệnh hình mắt én): Tricyclazole, Isoprothiolane, Fenoxanil, Kasugamycin.",
            mixingAndUsage: "• Chỉ phun thuốc sâu cuốn lá khi mật số cao (> 20-30 con/m²) ở tuổi 1 - tuổi 2 (sau khi bướm rộ 5-7 ngày).\n• Khi ruộng chớm xuất hiện vết chấm kim / mắt én đạo ôn lá: Ngưng ngay phân Đạm và phân bón lá có Đạm, giữ đủ nước ruộng (không để ruộng khô hạn) và phun thuốc đặc trị Tricyclazole / Isoprothiolane đủ lượng nước (2 bình 25L / công)."
        },
        {
            stage: "Giai đoạn 3: Làm đòng – Trước trổ (35 – 55 NSS)",
            pests: "Bệnh Khô vằn (Đốm vằn), Cháy bìa lá (Vi khuẩn), Rầy nâu lứa 2, Sâu đục thân",
            activeIngredients: "• Khô vằn & Lem lép hạt: Azoxystrobin + Difenoconazole (Amistar Top), Hexaconazole, Propiconazole, Validamycin.\n• Cháy bìa lá (Bạc lá vi khuẩn): Kasugamycin, Ningnanmycin, Bronopol, Bismerthiazol.\n• Rầy nâu: Pymetrozine, Dinotefuran, Nitenpyram, Triflumezopyrim.",
            mixingAndUsage: "• Vạch gốc lúa kiểm tra rầy cám (tuổi 1-2) và vết bệnh khô vằn ở bẹ lá sát mặt nước.\n• Khi phun trừ rầy nâu: Phải rẽ lúa hoặc chỉnh béc phun xuống sát gốc lúa nơi rầy cư trú và giữ mực nước ruộng 5cm để rầy không nhảy xuống đất trốn."
        },
        {
            stage: "Giai đoạn 4: Trổ lẹt xẹt (55–62 NSS) & Trổ đều (65–72 NSS)",
            pests: "Đạo ôn cổ bông (Thối cổ gié), Lem lép hạt, Rầy nâu cám cuối vụ, Nhện gié",
            activeIngredients: "• Bộ đôi chuẩn cử Trổ lẹt xẹt (5%) & Trổ đều (85%): Thuốc đặc trị Đạo ôn cổ bông (Tricyclazole 75WP / Fenoxanil) + Thuốc trị Lem lép hạt phổ rộng (Azoxystrobin + Difenoconazole hoặc Trifloxystrobin + Tebuconazole) + Thuốc vi khuẩn.",
            mixingAndUsage: "• Đây là 2 cử phun QUAN TRỌNG NHẤT quyết định năng suất và màu sáng của hạt lúa!\n• Phun vào sáng sớm (6h - 8h30) hoặc chiều mát (sau 15h30), tránh phun lúc 9h - 11h30 trưa khi hoa lúa đang phơi màu mở vỏ trấu thụ phấn."
        }
    ];

    function loadSeasonDb() {
        try {
            var raw = localStorage.getItem(SEASON_STORAGE_KEY);
            if (raw) {
                var parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.expenses)) {
                    seasonDb = parsed;
                    if (!seasonDb.metaByGroup) seasonDb.metaByGroup = {};
                    if (!seasonDb.landChecklist) seasonDb.landChecklist = {};
                    return;
                }
            }
        } catch (e) {}
        seasonDb = JSON.parse(JSON.stringify(DEFAULT_SEASON_DATA));
        saveSeasonDb();
    }

    function saveSeasonDb() {
        try {
            localStorage.setItem(SEASON_STORAGE_KEY, JSON.stringify(seasonDb));
        } catch (e) {}
    }

    function getSeasonMeta(grpId) {
        var key = (!grpId || grpId === "ALL") ? "grp_2026" : grpId;
        if (!seasonDb.metaByGroup[key]) {
            seasonDb.metaByGroup[key] = {
                areaCong: 10,
                areaUnitName: "Công tầm lớn (1.300m²)",
                sowingDate: "2026-05-15",
                riceVariety: "Đài Thơm 8",
                seedRatePerCong: 12,
                seedPricePerKg: 18500
            };
        }
        return seasonDb.metaByGroup[key];
    }

    function categoryMeta(cat) {
        if (cat === "land") return { icon: "🚜", name: "Làm đất", color: "#6D4C41", bg: "#EFEBE9" };
        if (cat === "seeds") return { icon: "🌱", name: "Giống lúa", color: "#2E7D32", bg: "#E8F5E9" };
        if (cat === "fertilizer") return { icon: "🧪", name: "Phân bón", color: "#1565C0", bg: "#E3F2FD" };
        if (cat === "pesticide") return { icon: "💊", name: "Thuốc BVTV", color: "#AD1457", bg: "#FCE4EC" };
        return { icon: "⚙️", name: "Thu hoạch & Khác", color: "#EF6C00", bg: "#FFF3E0" };
    }

    // Tính toán tổng thu (từ các phiếu cân), tổng chi phí (theo từng danh mục) và lãi ròng
    function calcSeasonSummary(grpIdFilter) {
        var core = window._AppCore;
        var db = core.getDb();
        var tickets = (db && Array.isArray(db.tickets)) ? db.tickets.filter(function (t) {
            return !grpIdFilter || grpIdFilter === "ALL" || t.groupId === grpIdFilter;
        }) : [];

        var totalRevenue = 0;
        var totalRiceKg = 0;
        var totalNetKg = 0;
        var totalBags = 0;
        tickets.forEach(function (t) {
            var st = core.calcTicketStats(t);
            totalRevenue += st.totalAmount;
            totalRiceKg += st.totalKg;
            totalNetKg += st.netKg;
            totalBags += st.bagCount;
        });

        var exps = (seasonDb.expenses || []).filter(function (e) {
            return !grpIdFilter || grpIdFilter === "ALL" || e.groupId === grpIdFilter;
        });

        var byCat = { land: 0, seeds: 0, fertilizer: 0, pesticide: 0, other: 0 };
        var totalExpense = 0;
        exps.forEach(function (e) {
            var amt = Math.round(Number(e.amount) || 0);
            var c = byCat.hasOwnProperty(e.category) ? e.category : "other";
            byCat[c] += amt;
            totalExpense += amt;
        });

        var meta = getSeasonMeta(grpIdFilter);
        var areaCong = Math.max(0.1, Number(meta.areaCong) || 10);
        var netProfit = totalRevenue - totalExpense;
        var costPerCong = Math.round(totalExpense / areaCong);
        var profitPerCong = Math.round(netProfit / areaCong);
        var costPerKg = totalNetKg > 0 ? Math.round(totalExpense / totalNetKg) : 0;
        var yieldPerCong = Number((totalRiceKg / areaCong).toFixed(1));

        return {
            ticketCount: tickets.length,
            totalBags: totalBags,
            totalRiceKg: Number(totalRiceKg.toFixed(1)),
            totalNetKg: Number(totalNetKg.toFixed(1)),
            totalRevenue: totalRevenue,
            totalExpense: totalExpense,
            netProfit: netProfit,
            areaCong: areaCong,
            areaUnitName: meta.areaUnitName || "Công (1.300m²)",
            costPerCong: costPerCong,
            profitPerCong: profitPerCong,
            costPerKg: costPerKg,
            yieldPerCong: yieldPerCong,
            byCat: byCat,
            expenses: exps
        };
    }

    function openSeasonManager(grpId, initialTab) {
        var core = window._AppCore;
        if (!core) return;
        core.haptic(15);
        window._fabMenuOpen = false;
        loadSeasonDb();

        if (grpId) {
            selectedGroupId = grpId;
        } else if (!selectedGroupId) {
            selectedGroupId = "ALL";
        }
        if (initialTab) {
            activeTab = initialTab;
        }
        renderSeasonScreen();
        window.scrollTo(0, 0);
    }

    function renderSeasonScreen() {
        var core = window._AppCore;
        core.setScreen("season");
        var db = core.getDb();
        var sum = calcSeasonSummary(selectedGroupId);
        var meta = getSeasonMeta(selectedGroupId);

        var appRoot = document.getElementById("appRoot");
        var html = "";

        // Header Quản Lý Mùa Vụ
        html += '<header class="app-header" style="background:#1B5E20;">';
        html += '  <div class="header-left">';
        html += '    <button class="header-btn" onclick="App.backToHome()">';
        html += '      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>';
        html += '    </button>';
        html += '    <div class="header-title">🌾 Quản Lý Mùa Vụ</div>';
        html += '  </div>';
        html += '  <div class="header-right">';
        html += '    <button class="excel-header-pill-btn" style="background:#2E7D32;" onclick="App.exportSeasonExcelModal()">';
        html += '      <span>📊 Xuất Excel</span>';
        html += '    </button>';
        html += '  </div>';
        html += '</header>';

        // Thanh chọn Mùa vụ / Nhóm & Diện tích ruộng
        html += '<div class="season-top-selector">';
        html += '  <div class="season-sel-row">';
        html += '    <div style="flex:1;">';
        html += '      <div class="season-sel-label">Mùa vụ / Nhóm:</div>';
        html += '      <select class="season-select-input" onchange="App.onChangeSeasonGroup(this.value)">';
        html += '        <option value="ALL"' + (selectedGroupId === "ALL" ? " selected" : "") + '>Tất cả mùa vụ (' + db.tickets.length + ' phiếu cân)</option>';
        db.groups.forEach(function (g) {
            html += '        <option value="' + g.id + '"' + (selectedGroupId === g.id ? " selected" : "") + '>Nhóm: ' + core.escapeHtml(g.name) + '</option>';
        });
        html += '      </select>';
        html += '    </div>';
        html += '    <div style="width:138px;" onclick="App.openEditSeasonMetaModal()">';
        html += '      <div class="season-sel-label">Diện tích & Giống ✎:</div>';
        html += '      <div class="season-meta-box">' + sum.areaCong + ' Công • ' + core.escapeHtml(meta.riceVariety || "Đài Thơm 8") + '</div>';
        html += '    </div>';
        html += '  </div>';
        html += '</div>';

        // Thanh 6 Tab Chức Năng Quản Lý Mùa Vụ
        var tabs = [
            { id: "overview", icon: "📊", label: "Tổng hợp & Lãi" },
            { id: "expenses", icon: "💰", label: "Sổ Chi Phí (" + sum.expenses.length + ")" },
            { id: "land", icon: "🚜", label: "Làm đất" },
            { id: "seeds", icon: "🌱", label: "Giống lúa" },
            { id: "fertilizer", icon: "🧪", label: "Phân bón" },
            { id: "pesticide", icon: "💊", label: "Thuốc BVTV" }
        ];
        html += '<div class="season-tabs-bar">';
        tabs.forEach(function (t) {
            var act = activeTab === t.id ? " active" : "";
            html += '<button class="season-tab-btn' + act + '" onclick="App.switchSeasonTab(\'' + t.id + '\')">';
            html += '  <span>' + t.icon + '</span><span>' + t.label + '</span>';
            html += '</button>';
        });
        html += '</div>';

        html += '<main class="season-main-container">';

        if (activeTab === "overview") {
            html += renderOverviewTab(sum, meta);
        } else if (activeTab === "expenses") {
            html += renderExpensesTab(sum);
        } else if (activeTab === "land") {
            html += renderLandTab(sum, meta);
        } else if (activeTab === "seeds") {
            html += renderSeedsTab(sum, meta);
        } else if (activeTab === "fertilizer") {
            html += renderFertilizerTab(sum, meta);
        } else if (activeTab === "pesticide") {
            html += renderPesticideTab(sum, meta);
        }

        html += '</main>';
        appRoot.innerHTML = html;
    }

    // ==================== TAB 1: TỔNG HỢP CHI PHÍ - DOANH THU - LỢI NHUẬN ====================
    function renderOverviewTab(sum, meta) {
        var core = window._AppCore;
        var html = "";

        // Thẻ Tổng Kết Lãi / Lỗ Mùa Vụ
        var isPositive = sum.netProfit >= 0;
        html += '<section class="season-card profit-hero-card">';
        html += '  <div class="profit-hero-top">';
        html += '    <div>';
        html += '      <div class="profit-hero-label">LỢI NHUẬN RÒNG (THU BÁN LÚA − CHI PHÍ)</div>';
        html += '      <div class="profit-hero-val" style="color:' + (isPositive ? '#1B5E20' : '#C62828') + ';">' + (isPositive ? '+' : '') + core.fmtInt(sum.netProfit) + ' đ</div>';
        html += '    </div>';
        html += '    <button class="btn-edit-area-pill" onclick="App.openEditSeasonMetaModal()">⚙️ Cài đặt ruộng</button>';
        html += '  </div>';

        html += '  <div class="profit-kpi-grid">';
        html += '    <div class="profit-kpi-box kpi-rev">';
        html += '      <div class="kpi-lbl">🌾 Tổng thu bán lúa</div>';
        html += '      <div class="kpi-num" style="color:#E64A19;">' + core.fmtInt(sum.totalRevenue) + ' đ</div>';
        html += '      <div class="kpi-sub">' + core.fmtKgWithComma(sum.totalRiceKg, 1) + ' kg (' + sum.totalBags + ' bao)</div>';
        html += '    </div>';
        html += '    <div class="profit-kpi-box kpi-exp">';
        html += '      <div class="kpi-lbl">💸 Tổng chi phí đầu tư</div>';
        html += '      <div class="kpi-num" style="color:#094679;">' + core.fmtInt(sum.totalExpense) + ' đ</div>';
        html += '      <div class="kpi-sub">' + sum.expenses.length + ' khoản chi vật tư & công</div>';
        html += '    </div>';
        html += '  </div>';

        html += '  <div class="profit-metrics-strip">';
        html += '    <div class="pm-item"><span>Chi phí / 1 Công:</span><b>' + core.fmtInt(sum.costPerCong) + ' đ</b></div>';
        html += '    <div class="pm-item"><span>Lãi ròng / 1 Công:</span><b style="color:#2E7D32;">' + core.fmtInt(sum.profitPerCong) + ' đ</b></div>';
        html += '    <div class="pm-item"><span>Giá thành 1 kg lúa:</span><b>' + core.fmtInt(sum.costPerKg) + ' đ/kg</b></div>';
        html += '    <div class="pm-item"><span>Năng suất bình quân:</span><b>' + sum.yieldPerCong + ' kg/công</b></div>';
        html += '  </div>';
        html += '</section>';

        // Bảng Cơ Cấu 5 Hạng Mục Chi Phí Mùa Vụ
        html += '<section class="season-card">';
        html += '  <div class="season-card-header">';
        html += '    <div class="season-card-title">📊 Cơ Cấu Chi Phí Canh Tác Theo Hạng Mục</div>';
        html += '    <button class="season-mini-btn" onclick="App.openAddExpenseModal(\'fertilizer\')">+ Thêm chi phí</button>';
        html += '  </div>';

        var cats = ["land", "seeds", "fertilizer", "pesticide", "other"];
        cats.forEach(function (cKey) {
            var cm = categoryMeta(cKey);
            var val = sum.byCat[cKey] || 0;
            var pct = sum.totalExpense > 0 ? Math.round((val / sum.totalExpense) * 100) : 0;
            html += '  <div class="cat-breakdown-row" onclick="App.filterExpenseByCategory(\'' + cKey + '\')">';
            html += '    <div class="cat-brk-top">';
            html += '      <span class="cat-brk-name"><span class="cat-badge-dot" style="background:' + cm.bg + ';color:' + cm.color + ';">' + cm.icon + '</span> <b>' + cm.name + '</b></span>';
            html += '      <span class="cat-brk-val"><b style="color:' + cm.color + ';">' + core.fmtInt(val) + ' đ</b> <small>(' + pct + '%)</small></span>';
            html += '    </div>';
            html += '    <div class="cat-progress-track">';
            html += '      <div class="cat-progress-fill" style="width:' + Math.max(pct, val > 0 ? 4 : 0) + '%;background:' + cm.color + ';"></div>';
            html += '    </div>';
            html += '  </div>';
        });
        html += '</section>';

        // Lối tắt chuyển nhanh sang các Cẩm nang Kỹ thuật & Công thức
        html += '<section class="season-card">';
        html += '  <div class="season-card-title" style="margin-bottom:10px;">📖 Sổ Tay Kỹ Thuật & Công Thức Canh Tác Chuẩn</div>';
        html += '  <div class="guide-shortcut-grid">';
        html += '    <div class="guide-shortcut-box" onclick="App.switchSeasonTab(\'land\')">';
        html += '      <div class="gs-icon">🚜</div>';
        html += '      <div class="gs-title">5 Bước Làm Đất</div>';
        html += '      <div class="gs-desc">Xử lý rơm rạ Trichoderma, hạ phèn, trang Laser & đánh rãnh</div>';
        html += '    </div>';
        html += '    <div class="guide-shortcut-box" onclick="App.switchSeasonTab(\'seeds\')">';
        html += '      <div class="gs-icon">🌱</div>';
        html += '      <div class="gs-title">Giống & Ngâm Ủ</div>';
        html += '      <div class="gs-desc">Đài Thơm 8, OM18, ST25, tính lượng giống & ủ nứt nanh</div>';
        html += '    </div>';
        html += '    <div class="guide-shortcut-box" onclick="App.switchSeasonTab(\'fertilizer\')">';
        html += '      <div class="gs-icon">🧪</div>';
        html += '      <div class="gs-title">Công Thức Phân Bón</div>';
        html += '      <div class="gs-desc">Máy tính Urea, DAP, NPK, Kali 3 đợt + xem tim đèn đón đòng</div>';
        html += '    </div>';
        html += '    <div class="guide-shortcut-box" onclick="App.switchSeasonTab(\'pesticide\')">';
        html += '      <div class="gs-icon">💊</div>';
        html += '      <div class="gs-title">Phác Đồ Thuốc BVTV</div>';
        html += '      <div class="gs-desc">Cách pha thuốc chuẩn (WP➔SC➔EC) & trị sâu bệnh 4 giai đoạn</div>';
        html += '    </div>';
        html += '  </div>';
        html += '</section>';

        return html;
    }

    // ==================== TAB 2: SỔ CHI PHÍ MÙA VỤ CHI TIẾT ====================
    function renderExpensesTab(sum) {
        var core = window._AppCore;
        var html = "";

        html += '<section class="season-card">';
        html += '  <div class="season-card-header">';
        html += '    <div>';
        html += '      <div class="season-card-title">💰 Nhật Ký Chi Phí Vật Tư & Công Làm</div>';
        html += '      <div style="font-size:12.5px;color:#546E7A;">Tổng chi: <b style="color:#E64A19;">' + core.fmtInt(sum.totalExpense) + ' đ</b> (' + core.fmtInt(sum.costPerCong) + ' đ/công)</div>';
        html += '    </div>';
        html += '    <button class="btn-save" style="background:#2E7D32;padding:7px 12px;font-size:13px;" onclick="App.openAddExpenseModal(\'fertilizer\')">+ Thêm khoản chi</button>';
        html += '  </div>';

        // Bộ lọc danh mục chi phí
        var filterChips = [
            { id: "ALL", label: "Tất cả (" + sum.expenses.length + ")" },
            { id: "land", label: "🚜 Làm đất" },
            { id: "seeds", label: "🌱 Giống" },
            { id: "fertilizer", label: "🧪 Phân bón" },
            { id: "pesticide", label: "💊 Thuốc BVTV" },
            { id: "other", label: "⚙️ Thu hoạch/Khác" }
        ];
        html += '  <div class="exp-filter-row">';
        filterChips.forEach(function (fc) {
            var act = expenseCategoryFilter === fc.id ? " active" : "";
            html += '<button class="exp-filter-chip' + act + '" onclick="App.setExpenseFilter(\'' + fc.id + '\')">' + fc.label + '</button>';
        });
        html += '  </div>';

        var filtered = sum.expenses.filter(function (e) {
            return expenseCategoryFilter === "ALL" || e.category === expenseCategoryFilter;
        });

        if (filtered.length === 0) {
            html += '  <div style="padding:20px;text-align:center;color:#78909C;font-size:14px;">Chưa có khoản chi phí nào trong mục này. Nhấn <b>+ Thêm khoản chi</b> để ghi chép.</div>';
        } else {
            html += '  <div class="exp-list-wrap">';
            filtered.forEach(function (item) {
                var cm = categoryMeta(item.category);
                html += '    <div class="exp-item-card">';
                html += '      <div class="exp-item-top">';
                html += '        <div class="exp-item-title-wrap">';
                html += '          <span class="exp-cat-tag" style="background:' + cm.bg + ';color:' + cm.color + ';">' + cm.icon + ' ' + cm.name + '</span>';
                html += '          <span class="exp-stage-tag">' + core.escapeHtml(item.stage || "") + '</span>';
                html += '        </div>';
                html += '        <div class="exp-item-date">' + core.escapeHtml(item.date || "") + '</div>';
                html += '      </div>';
                html += '      <div class="exp-item-name">' + core.escapeHtml(item.title) + '</div>';
                html += '      <div class="exp-item-math">';
                html += '        <span>SL: <b>' + item.quantity + ' ' + core.escapeHtml(item.unit || "") + '</b> × ' + core.fmtInt(item.unitPrice) + ' đ</span>';
                html += '        <span class="exp-item-total">' + core.fmtInt(item.amount) + ' đ</span>';
                html += '      </div>';
                if (item.usageNote) {
                    html += '      <div class="exp-item-note">💡 <b>Cách dùng / Ghi chú:</b> ' + core.escapeHtml(item.usageNote) + '</div>';
                }
                html += '      <div class="exp-item-actions">';
                html += '        <button class="exp-act-btn" onclick="App.openEditExpenseModal(\'' + item.id + '\')">✎ Sửa</button>';
                html += '        <button class="exp-act-btn del" onclick="App.deleteExpenseItem(\'' + item.id + '\')">🗑️ Xóa</button>';
                html += '      </div>';
                html += '    </div>';
            });
            html += '  </div>';
        }
        html += '</section>';
        return html;
    }

    // ==================== TAB 3: LÀM ĐẤT (QUY TRÌNH KỸ THUẬT & CHI PHÍ) ====================
    function renderLandTab(sum, meta) {
        var core = window._AppCore;
        var html = "";

        html += '<section class="season-card">';
        html += '  <div class="season-card-header">';
        html += '    <div>';
        html += '      <div class="season-card-title">🚜 Quy Trình 5 Bước Làm Đất Chuẩn Canh Tác Lúa</div>';
        html += '      <div style="font-size:12.5px;color:#546E7A;">Làm đất kỹ giúp giảm 50% cỏ dại, lúa cỏ, ngừa ngộ độc phèn & chống đổ ngã</div>';
        html += '    </div>';
        html += '    <button class="season-mini-btn" onclick="App.openAddExpenseModal(\'land\')">+ Ghi chi phí</button>';
        html += '  </div>';

        LAND_PREP_STEPS.forEach(function (st) {
            var checked = !!seasonDb.landChecklist[st.id];
            var estTotal = Math.round(st.defaultCostPerCong * sum.areaCong);
            html += '  <div class="tech-step-card' + (checked ? ' done-step' : '') + '">';
            html += '    <div class="tech-step-header">';
            html += '      <label class="tech-step-check" onclick="App.toggleLandStepCheck(\'' + st.id + '\')">';
            html += '        <span class="custom-checkbox' + (checked ? ' checked' : '') + '">' + (checked ? '✓' : '') + '</span>';
            html += '        <span class="tech-step-badge">Bước ' + st.stepNum + '</span>';
            html += '        <span class="tech-step-timing">' + core.escapeHtml(st.timing) + '</span>';
            html += '      </label>';
            html += '    </div>';
            html += '    <div class="tech-step-title">' + core.escapeHtml(st.title) + '</div>';
            html += '    <div class="tech-step-body">' + core.escapeHtml(st.method).replace(/\n/g, "<br/>") + '</div>';
            html += '    <div class="tech-step-footer">';
            html += '      <span style="font-size:12.5px;color:#455A64;">Chi phí tham khảo (' + sum.areaCong + ' công): <b>~' + core.fmtInt(estTotal) + ' đ</b></span>';
            html += '      <button class="btn-quick-add-exp" onclick="App.quickAddLandStepExpense(\'' + st.id + '\')">+ Đưa vào Sổ Chi Phí</button>';
            html += '    </div>';
            html += '  </div>';
        });

        html += '</section>';
        return html;
    }

    // ==================== TAB 4: GIỐNG LÚA (TÍNH LƯỢNG GIỐNG, NGÂM Ủ & ĐẶC TÍNH) ====================
    function renderSeedsTab(sum, meta) {
        var core = window._AppCore;
        var areaCong = sum.areaCong;
        var seedRate = Number(meta.seedRatePerCong) || 12;
        var seedPrice = Number(meta.seedPricePerKg) || 18500;
        var totalSeedKg = Number((areaCong * seedRate).toFixed(1));
        var totalSeedCost = Math.round(totalSeedKg * seedPrice);

        var html = "";

        // Máy tính lượng giống & Chi phí giống tự động
        html += '<section class="season-card">';
        html += '  <div class="season-card-title" style="margin-bottom:8px;">🌱 Công Cụ Tính Lượng Giống Sạ & Chi Phí Giống</div>';
        html += '  <div class="calc-grid-3">';
        html += '    <div><label class="calc-lbl">Diện tích (Công)</label><input id="inpCalcSeedArea" type="number" step="0.5" class="form-input" value="' + areaCong + '" oninput="App.onSeedCalcChange()" /></div>';
        html += '    <div><label class="calc-lbl">Mật độ (Kg/Công)</label><input id="inpCalcSeedRate" type="number" step="0.5" class="form-input" value="' + seedRate + '" oninput="App.onSeedCalcChange()" /></div>';
        html += '    <div><label class="calc-lbl">Giá giống (Đ/Kg)</label><input id="inpCalcSeedPrice" type="number" step="500" class="form-input" value="' + seedPrice + '" oninput="App.onSeedCalcChange()" /></div>';
        html += '  </div>';
        html += '  <div class="seed-calc-result-box">';
        html += '    <div>• Tổng lượng giống cần mua: <b id="lblTotalSeedKg" style="color:#1B5E20;font-size:16px;">' + totalSeedKg + ' Kg</b> (~' + Math.ceil(totalSeedKg / 40) + ' bao 40kg)</div>';
        html += '    <div>• Thành tiền dự tính: <b id="lblTotalSeedMoney" style="color:#E64A19;font-size:16px;">' + core.fmtInt(totalSeedCost) + ' đ</b></div>';
        html += '    <button class="btn-save" style="margin-top:8px;width:100%;background:#2E7D32;" onclick="App.addCalculatedSeedExpense()">+ Lưu khoản mua Giống này vào Sổ Chi Phí</button>';
        html += '  </div>';
        html += '</section>';

        // Quy trình Ngâm - Ủ Giống Lúa chuẩn
        html += '<section class="season-card">';
        html += '  <div class="season-card-title" style="margin-bottom:8px;">💧 Kỹ Thuật Ngâm – Ủ Giống Lúa Nảy Mầm Đều (>95%)</div>';
        html += '  <div class="seed-soak-steps">';
        html += '    <div class="soak-step"><b>1. Phơi nhẹ & Đãi hạt lửng:</b> Trước khi ngâm, phơi giống dưới nắng nhẹ 2-3 giờ để đánh thức mầm ngủ. Đãi hạt lép/lửng bằng nước muối pha 10-15% (quả trứng gà nổi lập lờ), sau đó rửa lại thật sạch bằng nước ngọt.</div>';
        html += '    <div class="soak-step"><b>2. Thời gian ngâm nước (24 – 30 giờ):</b> Ngâm trong nước sạch hoàn toàn. Cứ mỗi 8 - 10 giờ phải xả bỏ nước chua, rửa sạch nhớt và thay nước mới cho hạt lúa thở và hút đủ nước (hạt thóc nhìn trong suốt, bấm móng tay gãy đôi không còn nhân bột trắng).</div>';
        html += '    <div class="soak-step"><b>3. Kỹ thuật ủ ấm (36 – 48 giờ):</b> Đổ thóc ra rổ/bao vải thoáng khí, ủ nơi râm mát, giữ nhiệt độ đống ủ 30-32°C. Sau 12h kiểm tra đảo đều và tưới thêm nước ấm nếu khô.</div>';
        html += '    <div class="soak-step"><b>4. Chuẩn hạt giống khi đem sạ ("U mắt cóc"):</b> Rễ mầm vừa nhú hoặc dài bằng hạt thóc, mầm (chồi) dài bằng 1/2 hạt thóc (không để rễ quá dài dễ đứt rễ khi sạ máy/sạ tay). Trộn thuốc xử lý giống (Imidacloprid/Thiamethoxam) trước sạ 4-6h để ngừa bọ trĩ & rầy nâu 20 ngày đầu.</div>';
        html += '  </div>';
        html += '</section>';

        // Thư viện Đặc tính 6 Giống Lúa Chủ Lực
        html += '<section class="season-card">';
        html += '  <div class="season-card-title" style="margin-bottom:10px;">🌾 Cẩm Nang Đặc Tính Các Giống Lúa Chủ Lực</div>';
        RICE_VARIETIES_GUIDE.forEach(function (v) {
            html += '  <div class="variety-card">';
            html += '    <div class="variety-header">';
            html += '      <span class="variety-name">🌾 ' + core.escapeHtml(v.name) + '</span>';
            html += '      <span class="variety-days">' + core.escapeHtml(v.days) + '</span>';
            html += '    </div>';
            html += '    <div class="variety-row"><b>• Lượng giống sạ chuẩn:</b> <span style="color:#1B5E20;font-weight:700;">' + core.escapeHtml(v.seedRate) + '</span> | <b>Năng suất:</b> ' + core.escapeHtml(v.yield) + '</div>';
            html += '    <div class="variety-row"><b>• Chất lượng gạo:</b> ' + core.escapeHtml(v.riceQuality) + '</div>';
            html += '    <div class="variety-row"><b>• Ưu điểm:</b> ' + core.escapeHtml(v.strengths) + '</div>';
            html += '    <div class="variety-row" style="color:#C62828;"><b>• Lưu ý canh tác:</b> ' + core.escapeHtml(v.caution) + '</div>';
            html += '  </div>';
        });
        html += '</section>';

        return html;
    }

    // ==================== TAB 5: PHÂN BÓN (CÔNG THỨC 4 ĐỢT & MÁY TÍNH TỰ ĐỘNG) ====================
    function renderFertilizerTab(sum, meta) {
        var core = window._AppCore;
        var areaCong = sum.areaCong;
        var html = "";

        // Bảng Tổng Hợp Định Mức Phân Bón Tự Động Theo Diện Tích Ruộng
        html += '<section class="season-card">';
        html += '  <div class="season-card-header">';
        html += '    <div>';
        html += '      <div class="season-card-title">🧪 Bảng Tính Lượng Phân Bón Theo Diện Tích (' + areaCong + ' Công)</div>';
        html += '      <div style="font-size:12.5px;color:#546E7A;">Tự động quy đổi số Kg Urea, DAP, NPK, Kali cho ' + areaCong + ' ' + core.escapeHtml(sum.areaUnitName) + '</div>';
        html += '    </div>';
        html += '    <button class="season-mini-btn" onclick="App.openEditSeasonMetaModal()">Đổi diện tích</button>';
        html += '  </div>';

        html += '  <table class="fert-calc-table">';
        html += '    <thead><tr><th>Giai đoạn bón</th><th>Urea (Kg)</th><th>DAP (Kg)</th><th>NPK (Kg)</th><th>Kali (Kg)</th></tr></thead>';
        html += '    <tbody>';
        var totUrea = 0, totDap = 0, totNpk = 0, totKali = 0;
        FERTILIZER_STAGES.forEach(function (st, idx) {
            var u = Math.round(st.formulaPerCong.urea * areaCong);
            var d = Math.round(st.formulaPerCong.dap * areaCong);
            var n = Math.round(st.formulaPerCong.npk * areaCong);
            var k = Math.round(st.formulaPerCong.kali * areaCong);
            totUrea += u; totDap += d; totNpk += n; totKali += k;
            html += '      <tr>';
            html += '        <td style="text-align:left;font-weight:700;color:#094679;">Đợt ' + (idx + 1) + '</td>';
            html += '        <td>' + (u > 0 ? u : "—") + '</td>';
            html += '        <td>' + (d > 0 ? d : "—") + '</td>';
            html += '        <td>' + (n > 0 ? n : "—") + '</td>';
            html += '        <td>' + (k > 0 ? k : "—") + '</td>';
            html += '      </tr>';
        });
        html += '      <tr class="fert-total-row">';
        html += '        <td style="text-align:left;">TỔNG CẢ VỤ</td>';
        html += '        <td>' + totUrea + ' kg<br/><small>(' + (totUrea / 50).toFixed(1) + ' bao)</small></td>';
        html += '        <td>' + totDap + ' kg<br/><small>(' + (totDap / 50).toFixed(1) + ' bao)</small></td>';
        html += '        <td>' + totNpk + ' kg<br/><small>(' + (totNpk / 50).toFixed(1) + ' bao)</small></td>';
        html += '        <td>' + totKali + ' kg<br/><small>(' + (totKali / 50).toFixed(1) + ' bao)</small></td>';
        html += '      </tr>';
        html += '    </tbody>';
        html += '  </table>';
        html += '</section>';

        // Chi tiết kỹ thuật & cách bón từng đợt
        FERTILIZER_STAGES.forEach(function (st, idx) {
            var u = Math.round(st.formulaPerCong.urea * areaCong);
            var d = Math.round(st.formulaPerCong.dap * areaCong);
            var n = Math.round(st.formulaPerCong.npk * areaCong);
            var k = Math.round(st.formulaPerCong.kali * areaCong);
            var totalKgStage = u + d + n + k;

            html += '<section class="season-card">';
            html += '  <div class="fert-stage-badge">' + core.escapeHtml(st.stage) + '</div>';
            html += '  <div class="tech-step-title" style="margin-top:6px;">' + core.escapeHtml(st.title) + '</div>';
            html += '  <div class="fert-water-alert">💧 <b>Quản lý nước:</b> ' + core.escapeHtml(st.waterRule) + '</div>';
            html += '  <div class="tech-step-body">' + core.escapeHtml(st.howToUse).replace(/\n/g, "<br/>") + '</div>';
            html += '  <div class="tech-step-footer">';
            html += '    <span style="font-size:12.5px;color:#1565C0;">Tổng lượng đợt ' + (idx + 1) + ' (' + areaCong + ' công): <b>' + totalKgStage + ' Kg phân</b></span>';
            html += '    <button class="btn-quick-add-exp" onclick="App.quickAddFertilizerStageExpense(' + idx + ')">+ Ghi vào Sổ Chi Phí</button>';
            html += '  </div>';
            html += '</section>';
        });

        return html;
    }

    // ==================== TAB 6: THUỐC BVTV (CÁCH PHA, 4 ĐÚNG & PHÁC ĐỒ SÂU BỆNH) ====================
    function renderPesticideTab(sum, meta) {
        var core = window._AppCore;
        var html = "";

        // Quy tắc Vàng khi Phối Trộn & Pha Thuốc BVTV
        html += '<section class="season-card">';
        html += '  <div class="season-card-header">';
        html += '    <div class="season-card-title">⚗️ Quy Tắc Thứ Tự Pha Phối Trộn Nhiều Loại Thuốc</div>';
        html += '    <button class="season-mini-btn" onclick="App.openAddExpenseModal(\'pesticide\')">+ Ghi cử thuốc</button>';
        html += '  </div>';
        html += '  <div style="font-size:13.5px;color:#37474F;line-height:1.5;background:#FCE4EC;border:1px solid #F8BBD0;border-radius:10px;padding:10px 12px;margin-bottom:10px;">';
        html += '    <div><b>📌 Thứ tự pha chuẩn vào bình (Cho 1/2 nước sạch vào bình trước, khuấy tan từng loại rồi mới cho loại tiếp theo):</b></div>';
        html += '    <div style="margin-top:6px;font-weight:700;color:#880E4F;">1. Thuốc Bột thấm nước (WP) / Cốm (WG, DF) ➔ 2. Huyền phù sữa (SC, FL) ➔ 3. Dung dịch nước (SL) ➔ 4. Nhũ dầu (EC, OD) ➔ 5. Phân bón lá / Chất bám dính.</div>';
        html += '    <div style="margin-top:6px;font-size:12.5px;color:#AD1457;">⚠️ <b>Lưu ý:</b> Không pha quá 3-4 loại thuốc trong 1 bình; Không trộn thuốc gốc Đồng / Lưu huỳnh / Kháng sinh kiềm chung với phân bón lá vi lượng hoặc thuốc trừ sâu vi sinh.</div>';
        html += '  </div>';

        // Công cụ quy đổi liều lượng pha thuốc Bình 25L / Phuy 200L / Drone
        html += '  <div style="background:#F4F7FA;border:1px solid #CFD8DC;border-radius:10px;padding:10px 12px;">';
        html += '    <div style="font-size:13.5px;font-weight:700;color:#094679;margin-bottom:6px;">🧮 Quy Đổi Nhanh Lượng Nước & Số Bình Phun Cho ' + sum.areaCong + ' Công:</div>';
        html += '    <div style="font-size:13px;color:#37474F;display:flex;flex-direction:column;gap:4px;">';
        html += '      <div>• <b>Phun bình máy 25 Lít (1,5 – 2 bình/công):</b> Cần pha tổng cộng <b style="color:#1580D8;">' + Math.round(sum.areaCong * 1.6) + ' – ' + Math.round(sum.areaCong * 2) + ' bình 25L</b> (' + Math.round(sum.areaCong * 40) + ' - ' + Math.round(sum.areaCong * 50) + ' lít nước).</div>';
        html += '      <div>• <b>Phun bằng Phuy 200 Lít (1 phuy cho ~4 - 5 công):</b> Cần pha <b style="color:#1580D8;">' + (sum.areaCong / 4.5).toFixed(1) + ' phuy 200L</b>.</div>';
        html += '      <div>• <b>Phun Máy Bay Drone (2,5 – 3 lít nước/công):</b> Tổng lượng nước pha thuốc cho ' + sum.areaCong + ' công là <b style="color:#2E7D32;">' + Math.round(sum.areaCong * 2.8) + ' lít nước</b> (giữ nguyên lượng thuốc khuyến cáo theo diện tích).</div>';
        html += '    </div>';
        html += '  </div>';
        html += '</section>';

        // Phác đồ 4 giai đoạn
        PESTICIDE_GUIDE.forEach(function (pg, idx) {
            html += '<section class="season-card">';
            html += '  <div class="pest-stage-badge">' + core.escapeHtml(pg.stage) + '</div>';
            html += '  <div class="tech-step-title" style="margin-top:6px;color:#AD1457;">🎯 Đối tượng: ' + core.escapeHtml(pg.pests) + '</div>';
            html += '  <div style="font-size:13.5px;color:#094679;background:#E3F2FD;border-radius:8px;padding:8px 10px;margin:8px 0;">';
            html += '    <b>🧪 Hoạt chất thuốc đặc trị khuyên dùng:</b><br/>' + core.escapeHtml(pg.activeIngredients).replace(/\n/g, "<br/>");
            html += '  </div>';
            html += '  <div class="tech-step-body">' + core.escapeHtml(pg.mixingAndUsage).replace(/\n/g, "<br/>") + '</div>';
            html += '  <div class="tech-step-footer">';
            html += '    <span style="font-size:12px;color:#546E7A;">Nguyên tắc 4 Đúng: Đúng thuốc • Đúng liều • Đúng lúc • Đúng cách</span>';
            html += '    <button class="btn-quick-add-exp" onclick="App.quickAddPesticideStageExpense(' + idx + ')">+ Ghi cử phun này</button>';
            html += '  </div>';
            html += '</section>';
        });

        return html;
    }

    // ==================== CÁC HỘP THOẠI THÊM / SỬA CHI PHÍ & CÀI ĐẶT RUỘNG ====================
    function openEditSeasonMetaModal() {
        var core = window._AppCore;
        var meta = getSeasonMeta(selectedGroupId);
        var html = '<div class="dialog-title">⚙️ Cài Đặt Thông Tin Ruộng & Mùa Vụ</div>';
        html += '<div class="form-group"><label>Diện tích canh tác (Số Công / Ha):</label>';
        html += '<input id="inpSeasonArea" type="number" step="0.5" class="form-input" value="' + (meta.areaCong || 10) + '" /></div>';
        html += '<div class="form-group"><label>Loại đơn vị diện tích:</label>';
        html += '<select id="inpSeasonAreaUnit" class="form-input">';
        ["Công tầm lớn (1.300m²)", "Công tầm nhỏ (1.000m²)", "Hecta (10.000m²)"].forEach(function (u) {
            html += '<option value="' + u + '"' + (meta.areaUnitName === u ? ' selected' : '') + '>' + u + '</option>';
        });
        html += '</select></div>';
        html += '<div class="form-group"><label>Giống lúa gieo sạ:</label>';
        html += '<input id="inpSeasonVariety" type="text" class="form-input" value="' + core.escapeHtml(meta.riceVariety || "Đài Thơm 8") + '" /></div>';
        html += '<div class="form-group"><label>Ngày xuống giống (sạ lúa):</label>';
        html += '<input id="inpSeasonSowingDate" type="date" class="form-input" value="' + core.escapeHtml(meta.sowingDate || "2026-05-15") + '" /></div>';
        html += '<div class="dialog-actions">';
        html += '<button class="btn-cancel" onclick="App.closeDialog()">Hủy</button>';
        html += '<button class="btn-save" onclick="App.saveSeasonMetaModal()">Lưu cài đặt</button>';
        html += '</div>';
        core.showCustomDialog(html);
    }

    function openAddOrEditExpenseModal(defaultCat, editId) {
        var core = window._AppCore;
        var db = core.getDb();
        var existing = null;
        if (editId) {
            for (var i = 0; i < seasonDb.expenses.length; i++) {
                if (seasonDb.expenses[i].id === editId) {
                    existing = seasonDb.expenses[i];
                    break;
                }
            }
        }

        var now = new Date();
        var todayStr = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");

        var cat = existing ? existing.category : (defaultCat || "fertilizer");
        var grpId = existing ? existing.groupId : (selectedGroupId !== "ALL" ? selectedGroupId : (db.groups[0] ? db.groups[0].id : "grp_2026"));
        var stage = existing ? existing.stage : "Đợt 1 (7-10 NSS)";
        var dateVal = existing ? existing.date : todayStr;
        var titleVal = existing ? existing.title : "";
        var qtyVal = existing ? existing.quantity : 10;
        var unitVal = existing ? existing.unit : "Kg";
        var priceVal = existing ? existing.unitPrice : 15000;
        var noteVal = existing ? existing.usageNote : "";

        var html = '<div class="dialog-title">' + (existing ? '✎ Sửa Khoản Chi Phí Mùa Vụ' : '+ Thêm Chi Phí / Nhật Ký Canh Tác') + '</div>';
        html += '<div class="form-group"><label>Hạng mục:</label>';
        html += '<select id="inpExpCat" class="form-input">';
        [
            { id: "land", name: "🚜 Làm đất" },
            { id: "seeds", name: "🌱 Giống lúa" },
            { id: "fertilizer", name: "🧪 Phân bón" },
            { id: "pesticide", name: "💊 Thuốc BVTV" },
            { id: "other", name: "⚙️ Thu hoạch / Bơm nước / Khác" }
        ].forEach(function (c) {
            html += '<option value="' + c.id + '"' + (cat === c.id ? ' selected' : '') + '>' + c.name + '</option>';
        });
        html += '</select></div>';

        html += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">';
        html += '  <div class="form-group"><label>Thuộc Nhóm / Vụ:</label><select id="inpExpGrp" class="form-input">';
        db.groups.forEach(function (g) {
            html += '<option value="' + g.id + '"' + (g.id === grpId ? ' selected' : '') + '>' + core.escapeHtml(g.name) + '</option>';
        });
        html += '  </select></div>';
        html += '  <div class="form-group"><label>Giai đoạn lúa:</label><input id="inpExpStage" type="text" class="form-input" value="' + core.escapeHtml(stage) + '" placeholder="VD: 18-22 NSS" /></div>';
        html += '</div>';

        html += '<div class="form-group"><label>Tên vật tư (Phân, Thuốc, Giống) hoặc Công việc:</label>';
        html += '<input id="inpExpTitle" type="text" class="form-input" value="' + core.escapeHtml(titleVal) + '" placeholder="VD: Phân Urea Phú Mỹ + DAP..." /></div>';

        html += '<div style="display:grid;grid-template-columns:1fr 1fr 1.2fr;gap:8px;">';
        html += '  <div class="form-group"><label>Số lượng:</label><input id="inpExpQty" type="number" step="0.1" class="form-input" value="' + qtyVal + '" /></div>';
        html += '  <div class="form-group"><label>Đơn vị:</label><input id="inpExpUnit" type="text" class="form-input" value="' + core.escapeHtml(unitVal) + '" placeholder="Kg, Chai, Công" /></div>';
        html += '  <div class="form-group"><label>Đơn giá (Đ):</label><input id="inpExpPrice" type="number" class="form-input" value="' + priceVal + '" /></div>';
        html += '</div>';

        html += '<div class="form-group"><label>Cách pha / Liều lượng / Ghi chú kỹ thuật:</label>';
        html += '<input id="inpExpNote" type="text" class="form-input" value="' + core.escapeHtml(noteVal) + '" placeholder="VD: Bón 5kg Urea + 3kg DAP/công, giữ nước 3cm..." /></div>';

        html += '<div class="dialog-actions">';
        html += '<button class="btn-cancel" onclick="App.closeDialog()">Hủy</button>';
        html += '<button class="btn-save" style="background:#2E7D32;" onclick="App.saveExpenseModal(\'' + (existing ? existing.id : "") + '\')">Lưu vào sổ</button>';
        html += '</div>';
        core.showCustomDialog(html);
    }

    // ==================== XUẤT EXCEL BÁO CÁO MÙA VỤ & CHI PHÍ (.XLSX) ====================
    function buildSeasonExcelWorkbook() {
        var core = window._AppCore;
        var sum = calcSeasonSummary(selectedGroupId);
        var meta = getSeasonMeta(selectedGroupId);
        var grpObj = (selectedGroupId && selectedGroupId !== "ALL") ? core.getGroupById(selectedGroupId) : null;
        var grpTitle = grpObj ? ("NHÓM " + grpObj.name.toUpperCase()) : "TẤT CẢ MÙA VỤ";

        function cellS(v, s) { return { v: v == null ? "" : String(v), s: s || 0, t: "s" }; }
        function cellN(v, s) { return { v: Number(v) || 0, s: s || 0, t: "n" }; }

        // Sheet 1: Tổng hợp Chi phí - Doanh thu - Lợi nhuận & Nhật ký vật tư
        var rows = [];
        var merges = [];

        rows.push([
            cellS("BÁO CÁO QUẢN LÝ MÙA VỤ, CHI PHÍ & LỢI NHUẬN - " + grpTitle, 1),
            cellS("", 1), cellS("", 1), cellS("", 1), cellS("", 1), cellS("", 1), cellS("", 1), cellS("", 1)
        ]);
        merges.push("A1:H1");

        rows.push([
            cellS("Diện tích: " + sum.areaCong + " " + sum.areaUnitName + "   |   Giống lúa: " + (meta.riceVariety || "Đài Thơm 8") + "   |   Ngày sạ: " + (meta.sowingDate || ""), 2),
            cellS("", 2), cellS("", 2), cellS("", 2), cellS("", 2), cellS("", 2), cellS("", 2), cellS("", 2)
        ]);
        merges.push("A2:H2");
        rows.push([]);

        // Bảng cân đối Thu - Chi - Lãi ròng
        rows.push([cellS("CHỈ TIÊU HIỆU QUẢ KINH TẾ MÙA VỤ", 11), cellS("GIÁ TRỊ", 11), cellS("ĐƠN VỊ", 11), cellS("GHI CHÚ", 11), cellS("", 11)]);
        merges.push("D4:E4");

        var kpiRows = [
            { l: "1. Tổng sản lượng lúa thu hoạch", v: sum.totalRiceKg, s: 4, u: "KG", n: sum.totalBags + " bao (" + sum.ticketCount + " phiếu cân)" },
            { l: "2. Năng suất bình quân", v: sum.yieldPerCong, s: 9, u: "KG/Công", n: "Tính trên " + sum.areaCong + " công" },
            { l: "3. TỔNG THU BÁN LÚA", v: sum.totalRevenue, s: 6, u: "ĐỒNG", n: "Tổng thành tiền bán lúa" },
            { l: "4. Chi phí Làm đất", v: sum.byCat.land, s: 5, u: "ĐỒNG", n: "Cày xới, trang Laser, vôi, Trichoderma" },
            { l: "5. Chi phí Giống lúa", v: sum.byCat.seeds, s: 5, u: "ĐỒNG", n: "Giống lúa xác nhận" },
            { l: "6. Chi phí Phân bón", v: sum.byCat.fertilizer, s: 5, u: "ĐỒNG", n: "Urea, DAP, NPK, Kali các đợt" },
            { l: "7. Chi phí Thuốc BVTV", v: sum.byCat.pesticide, s: 5, u: "ĐỒNG", n: "Thuốc cỏ, ốc, sâu cuốn lá, đạo ôn, lem lép hạt" },
            { l: "8. Chi phí Thu hoạch & Khác", v: sum.byCat.other, s: 5, u: "ĐỒNG", n: "Máy gặt đập liên hợp, bơm tưới" },
            { l: "9. TỔNG CHI PHÍ ĐẦU TƯ", v: sum.totalExpense, s: 8, u: "ĐỒNG", n: "Bình quân " + core.fmtInt(sum.costPerCong) + " đ/công" },
            { l: "10. LỢI NHUẬN RÒNG (LÃI / LỖ)", v: sum.netProfit, s: 6, u: "ĐỒNG", n: "Lãi bình quân " + core.fmtInt(sum.profitPerCong) + " đ/công | Giá thành: " + core.fmtInt(sum.costPerKg) + " đ/kg" }
        ];

        kpiRows.forEach(function (kr) {
            var rNum = rows.length + 1;
            rows.push([cellS(kr.l, 3), cellN(kr.v, kr.s), cellS(kr.u, 10), cellS(kr.n, 15), cellS("", 15)]);
            merges.push("D" + rNum + ":E" + rNum);
        });

        rows.push([]);

        // Bảng chi tiết từng khoản chi phí & cách sử dụng
        rows.push([
            cellS("STT", 11),
            cellS("Ngày", 11),
            cellS("Hạng mục", 11),
            cellS("Giai đoạn lúa", 11),
            cellS("Tên vật tư (Phân, Thuốc, Giống, Làm đất)", 11),
            cellS("Số lượng", 11),
            cellS("Đơn giá (Đ)", 11),
            cellS("Thành tiền (Đ)", 11),
            cellS("Cách sử dụng / Liều lượng kỹ thuật", 11)
        ]);

        sum.expenses.forEach(function (e, idx) {
            var cm = categoryMeta(e.category);
            rows.push([
                cellN(idx + 1, 16),
                cellS(e.date || "", 16),
                cellS(cm.name, 16),
                cellS(e.stage || "", 16),
                cellS(e.title || "", 15),
                cellS((e.quantity || 0) + " " + (e.unit || ""), 16),
                cellN(e.unitPrice || 0, 5),
                cellN(e.amount || 0, 6),
                cellS(e.usageNote || "", 15)
            ]);
        });

        rows.push([
            cellS("TỔNG CHI PHÍ ĐẦU TƯ", 3),
            cellS("", 3), cellS("", 3), cellS("", 3), cellS("", 3), cellS("", 3), cellS("", 3),
            cellN(sum.totalExpense, 6),
            cellS("Lợi nhuận ròng: " + core.fmtInt(sum.netProfit) + " đồng", 14)
        ]);

        // Sheet 2: Công thức Phân bón & Phác đồ Thuốc BVTV chuẩn
        var guideRows = [];
        guideRows.push([cellS("CẨM NANG CÔNG THỨC PHÂN BÓN & THUỐC BVTV (" + sum.areaCong + " CÔNG)", 1), cellS("", 1), cellS("", 1), cellS("", 1), cellS("", 1)]);
        guideRows.push([]);
        guideRows.push([cellS("Giai đoạn bón phân", 11), cellS("Urea (Kg)", 11), cellS("DAP (Kg)", 11), cellS("NPK (Kg)", 11), cellS("Kali (Kg)", 11), cellS("Hướng dẫn kỹ thuật & Quản lý nước", 11)]);
        FERTILIZER_STAGES.forEach(function (st) {
            guideRows.push([
                cellS(st.stage + " - " + st.title, 3),
                cellN(Math.round(st.formulaPerCong.urea * sum.areaCong), 5),
                cellN(Math.round(st.formulaPerCong.dap * sum.areaCong), 5),
                cellN(Math.round(st.formulaPerCong.npk * sum.areaCong), 5),
                cellN(Math.round(st.formulaPerCong.kali * sum.areaCong), 5),
                cellS(st.waterRule + " | " + st.howToUse.replace(/\n/g, " "), 15)
            ]);
        });

        var now = new Date();
        var dTag = now.getFullYear() + String(now.getMonth() + 1).padStart(2, "0") + String(now.getDate()).padStart(2, "0");

        return {
            fileName: "QuanLyMuaVu_ChiPhi_" + dTag + ".xlsx",
            sheets: [
                {
                    name: "Chi phí & Lợi nhuận",
                    colWidths: [8, 14, 16, 18, 32, 14, 15, 18, 42],
                    rows: rows,
                    merges: merges
                },
                {
                    name: "Công thức Phân & Thuốc",
                    colWidths: [28, 12, 12, 12, 12, 55],
                    rows: guideRows,
                    merges: ["A1:E1"]
                }
            ]
        };
    }

    function attachSeasonManager() {
        loadSeasonDb();
        var core = window._AppCore;
        if (!window.App || !core) return;

        window.App.openSeasonManager = openSeasonManager;
        window.App.switchSeasonTab = function (tabId) {
            core.haptic(12);
            activeTab = tabId;
            renderSeasonScreen();
        };
        window.App.onChangeSeasonGroup = function (grpId) {
            selectedGroupId = grpId || "ALL";
            renderSeasonScreen();
        };
        window.App.filterExpenseByCategory = function (cat) {
            expenseCategoryFilter = cat || "ALL";
            activeTab = "expenses";
            renderSeasonScreen();
            window.scrollTo(0, 0);
        };
        window.App.setExpenseFilter = function (cat) {
            expenseCategoryFilter = cat || "ALL";
            renderSeasonScreen();
        };
        window.App.openEditSeasonMetaModal = openEditSeasonMetaModal;
        window.App.saveSeasonMetaModal = function () {
            var meta = getSeasonMeta(selectedGroupId);
            var aInp = document.getElementById("inpSeasonArea");
            var uInp = document.getElementById("inpSeasonAreaUnit");
            var vInp = document.getElementById("inpSeasonVariety");
            var dInp = document.getElementById("inpSeasonSowingDate");
            if (aInp) meta.areaCong = Math.max(0.5, Number(aInp.value) || 10);
            if (uInp) meta.areaUnitName = uInp.value;
            if (vInp && vInp.value.trim()) meta.riceVariety = vInp.value.trim();
            if (dInp && dInp.value) meta.sowingDate = dInp.value;
            saveSeasonDb();
            core.closeDialog();
            renderSeasonScreen();
            core.showToast("Đã cập nhật diện tích & thông tin ruộng!");
        };

        window.App.openAddExpenseModal = function (defaultCat) {
            openAddOrEditExpenseModal(defaultCat, null);
        };
        window.App.openEditExpenseModal = function (expId) {
            openAddOrEditExpenseModal(null, expId);
        };
        window.App.saveExpenseModal = function (editId) {
            var catEl = document.getElementById("inpExpCat");
            var grpEl = document.getElementById("inpExpGrp");
            var stgEl = document.getElementById("inpExpStage");
            var ttlEl = document.getElementById("inpExpTitle");
            var qtyEl = document.getElementById("inpExpQty");
            var untEl = document.getElementById("inpExpUnit");
            var prcEl = document.getElementById("inpExpPrice");
            var notEl = document.getElementById("inpExpNote");

            if (!ttlEl || !ttlEl.value.trim()) {
                core.showToast("Vui lòng nhập tên vật tư hoặc công việc!");
                return;
            }
            var qty = Math.max(0.1, Number(qtyEl ? qtyEl.value : 1) || 1);
            var prc = Math.max(0, Number(prcEl ? prcEl.value : 0) || 0);
            var amt = Math.round(qty * prc);
            var now = new Date();
            var todayStr = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");

            if (editId) {
                for (var i = 0; i < seasonDb.expenses.length; i++) {
                    if (seasonDb.expenses[i].id === editId) {
                        seasonDb.expenses[i].category = catEl ? catEl.value : "fertilizer";
                        seasonDb.expenses[i].groupId = grpEl ? grpEl.value : "grp_2026";
                        seasonDb.expenses[i].stage = stgEl ? stgEl.value.trim() : "";
                        seasonDb.expenses[i].title = ttlEl.value.trim();
                        seasonDb.expenses[i].quantity = qty;
                        seasonDb.expenses[i].unit = untEl ? untEl.value.trim() : "Kg";
                        seasonDb.expenses[i].unitPrice = prc;
                        seasonDb.expenses[i].amount = amt;
                        seasonDb.expenses[i].usageNote = notEl ? notEl.value.trim() : "";
                        break;
                    }
                }
            } else {
                seasonDb.expenses.unshift({
                    id: "exp_" + Date.now(),
                    groupId: grpEl ? grpEl.value : "grp_2026",
                    category: catEl ? catEl.value : "fertilizer",
                    stage: stgEl ? stgEl.value.trim() : "",
                    date: todayStr,
                    title: ttlEl.value.trim(),
                    quantity: qty,
                    unit: untEl ? untEl.value.trim() : "Kg",
                    unitPrice: prc,
                    amount: amt,
                    usageNote: notEl ? notEl.value.trim() : ""
                });
            }
            saveSeasonDb();
            core.closeDialog();
            renderSeasonScreen();
            core.showToast("Đã lưu vào Sổ Chi Phí Mùa Vụ!");
        };

        window.App.deleteExpenseItem = function (expId) {
            seasonDb.expenses = seasonDb.expenses.filter(function (e) { return e.id !== expId; });
            saveSeasonDb();
            renderSeasonScreen();
            core.showToast("Đã xóa khoản chi phí!");
        };

        // Tương tác Tab Làm Đất
        window.App.toggleLandStepCheck = function (stepId) {
            core.haptic(12);
            seasonDb.landChecklist[stepId] = !seasonDb.landChecklist[stepId];
            saveSeasonDb();
            renderSeasonScreen();
        };
        window.App.quickAddLandStepExpense = function (stepId) {
            var st = null;
            for (var i = 0; i < LAND_PREP_STEPS.length; i++) {
                if (LAND_PREP_STEPS[i].id === stepId) { st = LAND_PREP_STEPS[i]; break; }
            }
            if (!st) return;
            var sum = calcSeasonSummary(selectedGroupId);
            var db = core.getDb();
            var targetGrp = selectedGroupId !== "ALL" ? selectedGroupId : (db.groups[0] ? db.groups[0].id : "grp_2026");
            var now = new Date();
            var todayStr = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");

            seasonDb.expenses.unshift({
                id: "exp_" + Date.now(),
                groupId: targetGrp,
                category: "land",
                stage: st.timing,
                date: todayStr,
                title: st.title,
                quantity: sum.areaCong,
                unit: "Công",
                unitPrice: st.defaultCostPerCong,
                amount: Math.round(sum.areaCong * st.defaultCostPerCong),
                usageNote: st.method.split("\n")[0].replace("• ", "")
            });
            saveSeasonDb();
            activeTab = "expenses";
            expenseCategoryFilter = "land";
            renderSeasonScreen();
            core.showToast("✅ Đã thêm '" + st.title + "' vào Sổ Chi Phí!");
        };

        // Tương tác Tab Giống Lúa
        window.App.onSeedCalcChange = function () {
            var aEl = document.getElementById("inpCalcSeedArea");
            var rEl = document.getElementById("inpCalcSeedRate");
            var pEl = document.getElementById("inpCalcSeedPrice");
            var area = Math.max(0.5, Number(aEl ? aEl.value : 10) || 10);
            var rate = Math.max(1, Number(rEl ? rEl.value : 12) || 12);
            var price = Math.max(0, Number(pEl ? pEl.value : 18500) || 18500);

            var meta = getSeasonMeta(selectedGroupId);
            meta.areaCong = area;
            meta.seedRatePerCong = rate;
            meta.seedPricePerKg = price;
            saveSeasonDb();

            var totalKg = Number((area * rate).toFixed(1));
            var totalMoney = Math.round(totalKg * price);
            var kgLbl = document.getElementById("lblTotalSeedKg");
            var mnLbl = document.getElementById("lblTotalSeedMoney");
            if (kgLbl) kgLbl.textContent = totalKg + " Kg";
            if (mnLbl) mnLbl.textContent = core.fmtInt(totalMoney) + " đ";
        };

        window.App.addCalculatedSeedExpense = function () {
            var meta = getSeasonMeta(selectedGroupId);
            var area = Number(meta.areaCong) || 10;
            var rate = Number(meta.seedRatePerCong) || 12;
            var price = Number(meta.seedPricePerKg) || 18500;
            var totalKg = Number((area * rate).toFixed(1));
            var db = core.getDb();
            var targetGrp = selectedGroupId !== "ALL" ? selectedGroupId : (db.groups[0] ? db.groups[0].id : "grp_2026");
            var now = new Date();
            var todayStr = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");

            seasonDb.expenses.unshift({
                id: "exp_" + Date.now(),
                groupId: targetGrp,
                category: "seeds",
                stage: "Xuống giống (0 NSS)",
                date: todayStr,
                title: "Giống lúa " + (meta.riceVariety || "Đài Thơm 8") + " (Sạ " + rate + " kg/công)",
                quantity: totalKg,
                unit: "Kg",
                unitPrice: price,
                amount: Math.round(totalKg * price),
                usageNote: "Đãi nước muối 10%, ngâm 24h, ủ ấm 36h nứt nanh u mắt cóc."
            });
            saveSeasonDb();
            activeTab = "expenses";
            expenseCategoryFilter = "seeds";
            renderSeasonScreen();
            core.showToast("✅ Đã lưu chi phí Giống lúa vào Sổ Chi Phí!");
        };

        // Tương tác Tab Phân Bón
        window.App.quickAddFertilizerStageExpense = function (stageIdx) {
            var st = FERTILIZER_STAGES[stageIdx];
            if (!st) return;
            var sum = calcSeasonSummary(selectedGroupId);
            var area = sum.areaCong;
            var u = Math.round(st.formulaPerCong.urea * area);
            var d = Math.round(st.formulaPerCong.dap * area);
            var n = Math.round(st.formulaPerCong.npk * area);
            var k = Math.round(st.formulaPerCong.kali * area);
            var totalKg = u + d + n + k;
            var parts = [];
            if (u > 0) parts.push("Urea " + u + "kg");
            if (d > 0) parts.push("DAP " + d + "kg");
            if (n > 0) parts.push("NPK " + n + "kg");
            if (k > 0) parts.push("Kali " + k + "kg");

            var db = core.getDb();
            var targetGrp = selectedGroupId !== "ALL" ? selectedGroupId : (db.groups[0] ? db.groups[0].id : "grp_2026");
            var now = new Date();
            var todayStr = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");

            seasonDb.expenses.unshift({
                id: "exp_" + Date.now(),
                groupId: targetGrp,
                category: "fertilizer",
                stage: st.stage,
                date: todayStr,
                title: st.title + ": " + parts.join(" + "),
                quantity: totalKg,
                unit: "Kg",
                unitPrice: 14800,
                amount: Math.round(totalKg * 14800),
                usageNote: st.waterRule
            });
            saveSeasonDb();
            activeTab = "expenses";
            expenseCategoryFilter = "fertilizer";
            renderSeasonScreen();
            core.showToast("✅ Đã thêm '" + st.stage + "' vào Sổ Chi Phí!");
        };

        // Tương tác Tab Thuốc BVTV
        window.App.quickAddPesticideStageExpense = function (pIdx) {
            var pg = PESTICIDE_GUIDE[pIdx];
            if (!pg) return;
            var sum = calcSeasonSummary(selectedGroupId);
            var db = core.getDb();
            var targetGrp = selectedGroupId !== "ALL" ? selectedGroupId : (db.groups[0] ? db.groups[0].id : "grp_2026");
            var now = new Date();
            var todayStr = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");

            seasonDb.expenses.unshift({
                id: "exp_" + Date.now(),
                groupId: targetGrp,
                category: "pesticide",
                stage: pg.stage,
                date: todayStr,
                title: "Phun thuốc " + pg.stage + " (" + pg.pests + ")",
                quantity: sum.areaCong,
                unit: "Công",
                unitPrice: 120000,
                amount: Math.round(sum.areaCong * 120000),
                usageNote: pg.activeIngredients.replace(/\n/g, " | ")
            });
            saveSeasonDb();
            activeTab = "expenses";
            expenseCategoryFilter = "pesticide";
            renderSeasonScreen();
            core.showToast("✅ Đã ghi cử phun thuốc vào Sổ Chi Phí!");
        };

        // Xuất Excel Mùa Vụ
        window.App.exportSeasonExcelModal = function () {
            var sum = calcSeasonSummary(selectedGroupId);
            var html = '<div class="dialog-title" style="color:#1B5E20;">📊 Xuất Excel Quản Lý Mùa Vụ & Chi Phí</div>';
            html += '<div style="font-size:13.5px;color:#37474F;background:#E8F5E9;border:1px solid #A5D6A7;border-radius:8px;padding:10px;margin-bottom:12px;">';
            html += '  <div>• <b>Tổng thu bán lúa:</b> ' + core.fmtInt(sum.totalRevenue) + ' đ</div>';
            html += '  <div>• <b>Tổng chi phí đầu tư:</b> ' + core.fmtInt(sum.totalExpense) + ' đ (' + sum.expenses.length + ' khoản chi)</div>';
            html += '  <div>• <b>Lợi nhuận ròng:</b> <b style="color:#1B5E20;">' + core.fmtInt(sum.netProfit) + ' đ</b></div>';
            html += '  <div style="margin-top:4px;font-size:12px;color:#2E7D32;">✔ File <b>.xlsx</b> gồm Sheet Báo cáo Chi phí - Lợi nhuận và Sheet Công thức Phân bón & Thuốc BVTV.</div>';
            html += '</div>';
            html += '<div style="display:flex;flex-direction:column;gap:8px;">';
            html += '  <button class="btn-save" style="background:#1D6F42;width:100%;" onclick="App.doExportSeasonExcel(\'save\')">📥 Lưu vào máy (Tải về / Download)</button>';
            html += '  <button class="btn-save" style="background:#1580D8;width:100%;" onclick="App.doExportSeasonExcel(\'share\')">📤 Xuất & Chia sẻ qua Zalo / Messenger</button>';
            html += '  <button class="btn-save" style="background:#00796B;width:100%;" onclick="App.doExportSeasonExcel(\'open\')">📂 Xuất & Mở xem ngay trên Excel</button>';
            html += '</div>';
            html += '<div class="dialog-actions"><button class="btn-cancel" onclick="App.closeDialog()">Đóng</button></div>';
            core.showCustomDialog(html);
        };

        window.App.doExportSeasonExcel = function (actionMode) {
            var wb = buildSeasonExcelWorkbook();
            if (window.AndroidBridge && typeof window.AndroidBridge.exportExcelXlsx === "function") {
                var res = window.AndroidBridge.exportExcelXlsx(JSON.stringify(wb), actionMode || "save");
                core.closeDialog();
                if (res && res.indexOf("OK:") === 0) {
                    core.showToast("✅ Đã xuất file Excel Mùa Vụ: " + res.slice(3));
                }
            } else if (location.protocol.indexOf("http") === 0) {
                fetch("/api/export-excel", {
                    method: "POST",
                    headers: { "Content-Type": "application/json; charset=UTF-8" },
                    body: JSON.stringify(wb)
                }).then(function (r) { return r.json(); }).then(function (d) {
                    core.closeDialog();
                    core.showToast("✅ Đã lưu file Excel trên Windows: " + (d.savedPath || wb.fileName));
                }).catch(function () {
                    core.closeDialog();
                });
            } else {
                core.closeDialog();
                core.showToast("✅ Đã xuất báo cáo Excel Mùa Vụ: " + wb.fileName);
            }
        };

        // ==================== ĐỒNG BỘ 2 CHIỀU SAMSUNG GALAXY S24 FE ⇄ WINDOWS 10 / 11 ====================
        var PC_SYNC_CFG_KEY = "SOCANLUA_PC_SYNC_CFG_V1";
        var isWindowsDesktopHost = (location.protocol.indexOf("http") === 0);
        var lastKnownServerRevision = 0;

        function getPcSyncConfig() {
            var cfg = { hostPort: "", liveSync: true, lastSyncTime: "" };
            try {
                var raw = localStorage.getItem(PC_SYNC_CFG_KEY);
                if (raw) {
                    var p = JSON.parse(raw);
                    if (p && typeof p === "object") {
                        cfg.hostPort = p.hostPort || "";
                        cfg.liveSync = p.liveSync !== undefined ? !!p.liveSync : true;
                        cfg.lastSyncTime = p.lastSyncTime || "";
                    }
                }
            } catch (e) {}
            return cfg;
        }

        function savePcSyncConfig(cfg) {
            try {
                localStorage.setItem(PC_SYNC_CFG_KEY, JSON.stringify(cfg));
            } catch (e) {}
        }

        // Gộp thông minh 2 chiều (Smart 2-Way Merge) không làm mất dữ liệu ở cả S24 FE lẫn Windows 10/11
        function mergeTwoWayBundle(localBundle, remoteBundle) {
            if (!remoteBundle || typeof remoteBundle !== "object") return localBundle;
            var lDb = (localBundle && localBundle.db) ? localBundle.db : core.getDb();
            var rDb = remoteBundle.db || {};
            var lSeason = (localBundle && localBundle.seasonDb) ? localBundle.seasonDb : seasonDb;
            var rSeason = remoteBundle.seasonDb || {};

            // 1. Gộp danh sách Nhóm (Groups)
            var groupMap = {};
            var mergedGroups = [];
            (lDb.groups || []).concat(rDb.groups || []).forEach(function (g) {
                if (!g || !g.id) return;
                if (!groupMap[g.id]) {
                    groupMap[g.id] = JSON.parse(JSON.stringify(g));
                    mergedGroups.push(groupMap[g.id]);
                } else if (g.phone && !groupMap[g.id].phone) {
                    groupMap[g.id].phone = g.phone;
                }
            });

            // 2. Gộp danh sách Phiếu Cân (Tickets) - Ưu tiên bản có nhiều bao hơn hoặc mới cập nhật hơn
            var ticketMap = {};
            var mergedTickets = [];
            (rDb.tickets || []).concat(lDb.tickets || []).forEach(function (t) {
                if (!t || !t.id) return;
                if (!ticketMap[t.id]) {
                    ticketMap[t.id] = JSON.parse(JSON.stringify(t));
                    mergedTickets.push(ticketMap[t.id]);
                } else {
                    var existing = ticketMap[t.id];
                    var existingBags = Array.isArray(existing.bags) ? existing.bags.length : 0;
                    var candidateBags = Array.isArray(t.bags) ? t.bags.length : 0;
                    if (candidateBags > existingBags || (candidateBags === existingBags && (Number(t.paid) > Number(existing.paid) || Number(t.deposit) > Number(existing.deposit)))) {
                        var idx = mergedTickets.indexOf(existing);
                        var copy = JSON.parse(JSON.stringify(t));
                        ticketMap[t.id] = copy;
                        if (idx !== -1) mergedTickets[idx] = copy;
                    }
                }
            });

            // 3. Gộp Sổ Chi Phí Mùa Vụ (Season Expenses)
            var expMap = {};
            var mergedExpenses = [];
            var lExps = (lSeason && Array.isArray(lSeason.expenses)) ? lSeason.expenses : [];
            var rExps = (rSeason && Array.isArray(rSeason.expenses)) ? rSeason.expenses : [];
            rExps.concat(lExps).forEach(function (ex) {
                if (!ex || !ex.id) return;
                if (!expMap[ex.id]) {
                    expMap[ex.id] = JSON.parse(JSON.stringify(ex));
                    mergedExpenses.push(expMap[ex.id]);
                }
            });

            var mergedMeta = Object.assign({}, (rSeason && rSeason.metaByGroup) || {}, (lSeason && lSeason.metaByGroup) || {});
            var mergedLand = Object.assign({}, (rSeason && rSeason.landChecklist) || {}, (lSeason && lSeason.landChecklist) || {});

            return {
                db: {
                    viewMode: lDb.viewMode || "cards",
                    sortOrder: lDb.sortOrder || "default",
                    groups: mergedGroups,
                    tickets: mergedTickets,
                    trash: lDb.trash || []
                },
                seasonDb: {
                    metaByGroup: mergedMeta,
                    landChecklist: mergedLand,
                    expenses: mergedExpenses
                }
            };
        }

        function applyFullBundleToApp(bundle) {
            if (!bundle) return;
            var db = core.getDb();
            if (bundle.db) {
                if (Array.isArray(bundle.db.groups)) db.groups = bundle.db.groups;
                if (Array.isArray(bundle.db.tickets)) db.tickets = bundle.db.tickets;
                if (Array.isArray(bundle.db.trash)) db.trash = bundle.db.trash;
                core.saveDb();
            }
            if (bundle.seasonDb) {
                if (bundle.seasonDb.metaByGroup) seasonDb.metaByGroup = bundle.seasonDb.metaByGroup;
                if (bundle.seasonDb.landChecklist) seasonDb.landChecklist = bundle.seasonDb.landChecklist;
                if (Array.isArray(bundle.seasonDb.expenses)) seasonDb.expenses = bundle.seasonDb.expenses;
                saveSeasonDb();
            }
            var scr = core.getScreen();
            if (scr === "season") renderSeasonScreen();
            else if (scr === "detail") core.renderDetailScreen();
            else if (scr === "home") core.renderHomeScreen();
        }

        function getCurrentFullBundle(sourceName) {
            var now = new Date();
            var timeStr = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0") + ":" + String(now.getSeconds()).padStart(2, "0") + " " + String(now.getDate()).padStart(2, "0") + "/" + String(now.getMonth() + 1).padStart(2, "0") + "/" + now.getFullYear();
            return {
                sourceDevice: sourceName || (isWindowsDesktopHost ? "Windows 10/11 PC" : "Samsung Galaxy S24 FE"),
                syncTime: timeStr,
                db: core.getDb(),
                seasonDb: seasonDb
            };
        }

        // Hộp thoại Đồng Bộ 2 Chiều với App Windows 10/11 trên Samsung Galaxy S24 FE
        function openPcSyncModal() {
            core.haptic(15);
            window._fabMenuOpen = false;
            var cfg = getPcSyncConfig();
            var myIp = "";
            if (window.AndroidBridge && typeof window.AndroidBridge.getDeviceLanIp === "function") {
                try { myIp = window.AndroidBridge.getDeviceLanIp() || ""; } catch (e) {}
            }

            var html = '<div class="dialog-title" style="color:#094679;display:flex;align-items:center;gap:8px;">';
            html += '  <span>💻 Đồng Bộ Windows 10/11 ⇄ S24 FE</span>';
            html += '</div>';

            html += '<div style="font-size:13px;color:#37474F;background:#E3F2FD;border:1px solid #90CAF9;border-radius:8px;padding:10px;margin-bottom:10px;">';
            html += '  <div>📱 <b>Thiết bị:</b> Samsung Galaxy S24 FE ' + (myIp ? ('(IP: <b>' + core.escapeHtml(myIp) + '</b>)') : '') + '</div>';
            html += '  <div style="margin-top:3px;">🕒 <b>Lần đồng bộ cuối:</b> <span id="lblLastSyncTime">' + core.escapeHtml(cfg.lastSyncTime || "Chưa đồng bộ") + '</span></div>';
            html += '</div>';

            html += '<div class="form-group" style="margin-bottom:8px;">';
            html += '  <label>Địa chỉ IP Máy tính Windows 10/11 (Cổng 8686):</label>';
            html += '  <div style="display:flex;gap:6px;">';
            html += '    <input id="inpPcSyncHost" type="text" class="form-input" style="flex:1;" value="' + core.escapeHtml(cfg.hostPort || (myIp ? myIp.replace(/\.\d+$/, ".10:8686") : "192.168.1.10:8686")) + '" placeholder="VD: 192.168.1.10:8686" />';
            html += '    <button class="btn-save" style="background:#094679;padding:0 12px;white-space:nowrap;" onclick="App.autoDiscoverWindowsPc()">🔍 Tìm PC</button>';
            html += '  </div>';
            html += '</div>';

            html += '<div id="pcSyncStatusBanner" style="display:none;font-size:13px;padding:8px 10px;border-radius:8px;margin-bottom:10px;"></div>';

            html += '<label style="display:flex;align-items:center;gap:8px;font-size:13.5px;color:#1B5E20;background:#F1F8E9;border:1px solid #A5D6A7;padding:8px 10px;border-radius:8px;margin-bottom:12px;cursor:pointer;">';
            html += '  <input id="chkLiveSyncPc" type="checkbox" style="width:18px;height:18px;accent-color:#2E7D32;" ' + (cfg.liveSync ? 'checked' : '') + ' onchange="App.toggleLiveSyncPc(this.checked)" />';
            html += '  <span><b>⚡ Tự động đồng bộ trực tiếp (Live Sync)</b> sang màn hình Windows khi nhập cân lúa</span>';
            html += '</label>';

            html += '<div style="display:flex;flex-direction:column;gap:8px;">';
            html += '  <button class="btn-save" style="background:#1B5E20;width:100%;" onclick="App.runPcSyncAction(\'merge\')">🔄 Đồng Bộ Gộp 2 Chiều (S24 FE ⇄ Windows 10/11)</button>';
            html += '  <button class="btn-save" style="background:#1580D8;width:100%;" onclick="App.runPcSyncAction(\'push\')">📤 Đẩy dữ liệu từ S24 FE ➔ Máy tính Windows</button>';
            html += '  <button class="btn-save" style="background:#EF6C00;width:100%;" onclick="App.runPcSyncAction(\'pull\')">📥 Tải dữ liệu từ Máy tính Windows ➔ S24 FE</button>';
            html += '  <button class="btn-cancel" style="width:100%;border:1px solid #CFD8DC;" onclick="App.closeDialog();App.onFabImportFile()">📄 Hoặc Đồng bộ qua File JSON (.json)</button>';
            html += '</div>';

            html += '<div class="dialog-actions"><button class="btn-cancel" onclick="App.closeDialog()">Đóng</button></div>';
            core.showCustomDialog(html);
        }

        function showSyncBanner(msg, isError) {
            var el = document.getElementById("pcSyncStatusBanner");
            if (!el) return;
            el.style.display = "block";
            el.style.background = isError ? "#FFEBEE" : "#E8F5E9";
            el.style.color = isError ? "#C62828" : "#1B5E20";
            el.style.border = isError ? "1px solid #FFCDD2" : "1px solid #A5D6A7";
            el.innerHTML = msg;
        }

        window.App.openPcSyncModal = openPcSyncModal;
        window.App.onFabCloudData = openPcSyncModal;

        window.App.toggleLiveSyncPc = function (checked) {
            var cfg = getPcSyncConfig();
            cfg.liveSync = !!checked;
            savePcSyncConfig(cfg);
        };

        window.App.autoDiscoverWindowsPc = function () {
            showSyncBanner("⏳ Đang quét mạng Wi-Fi để tìm máy tính đang chạy <b>SoCanLua_2.0_Windows.exe</b>...", false);
            setTimeout(function () {
                if (window.AndroidBridge && typeof window.AndroidBridge.discoverWindowsPcServer === "function") {
                    var res = window.AndroidBridge.discoverWindowsPcServer(8686);
                    if (res && res.indexOf("FOUND:") === 0) {
                        var payload = res.slice(6);
                        var parts = payload.split("|");
                        var hostPort = parts[0];
                        var inp = document.getElementById("inpPcSyncHost");
                        if (inp) inp.value = hostPort;
                        var cfg = getPcSyncConfig();
                        cfg.hostPort = hostPort;
                        savePcSyncConfig(cfg);
                        showSyncBanner("✅ Đã tìm thấy Máy tính Windows tại: <b>" + core.escapeHtml(hostPort) + "</b>", false);
                    } else if (res === "ERR:NO_WIFI") {
                        showSyncBanner("⚠️ Điện thoại chưa kết nối mạng Wi-Fi chung với máy tính!", true);
                    } else {
                        showSyncBanner("⚠️ Không tìm thấy tự động. Hãy mở <b>SoCanLua_2.0_Windows.exe</b> trên máy tính và nhập IP hiển thị trên cửa sổ Windows.", true);
                    }
                } else {
                    showSyncBanner("ℹ️ Đang chạy trên máy tính Windows (127.0.0.1:8686).", false);
                }
            }, 60);
        };

        window.App.runPcSyncAction = function (mode) {
            var inp = document.getElementById("inpPcSyncHost");
            var hostPort = inp ? inp.value.trim() : "";
            if (!hostPort) {
                showSyncBanner("⚠️ Vui lòng nhập địa chỉ IP của máy tính Windows (VD: 192.168.1.10:8686)!", true);
                return;
            }
            var cfg = getPcSyncConfig();
            cfg.hostPort = hostPort;
            savePcSyncConfig(cfg);

            showSyncBanner("⏳ Đang kết nối đồng bộ với Máy tính Windows (<b>" + core.escapeHtml(hostPort) + "</b>)...", false);

            var localBundle = getCurrentFullBundle("Samsung Galaxy S24 FE");

            if (window.AndroidBridge && typeof window.AndroidBridge.syncWithWindowsServer === "function") {
                setTimeout(function () {
                    if (mode === "pull") {
                        var pullRes = window.AndroidBridge.syncWithWindowsServer(hostPort, "pull", "");
                        if (pullRes && pullRes.indexOf("OK:") === 0) {
                            try {
                                var remoteBundle = JSON.parse(pullRes.slice(3));
                                applyFullBundleToApp(remoteBundle);
                                cfg.lastSyncTime = localBundle.syncTime;
                                savePcSyncConfig(cfg);
                                showSyncBanner("✅ Đã tải toàn bộ dữ liệu từ Máy tính Windows 10/11 về Samsung S24 FE thành công!", false);
                                core.showToast("✅ Đã đồng bộ dữ liệu từ Windows về S24 FE!");
                            } catch (e) {
                                showSyncBanner("❌ Lỗi đọc dữ liệu từ máy tính: " + e.message, true);
                            }
                        } else {
                            showSyncBanner("❌ Không thể kết nối tới Máy tính (" + core.escapeHtml(pullRes) + "). Hãy kiểm tra IP và đảm bảo SoCanLua_2.0_Windows.exe đang mở!", true);
                        }
                    } else if (mode === "push") {
                        var pushRes = window.AndroidBridge.syncWithWindowsServer(hostPort, "push", JSON.stringify(localBundle));
                        if (pushRes && pushRes.indexOf("OK:") === 0) {
                            cfg.lastSyncTime = localBundle.syncTime;
                            savePcSyncConfig(cfg);
                            showSyncBanner("✅ Đã đẩy toàn bộ dữ liệu từ Samsung S24 FE lên Máy tính Windows 10/11 thành công!", false);
                            core.showToast("✅ Đã gửi dữ liệu lên Máy tính Windows!");
                        } else {
                            showSyncBanner("❌ Không thể gửi dữ liệu tới Máy tính (" + core.escapeHtml(pushRes) + ").", true);
                        }
                    } else {
                        // Chế độ Merge 2 chiều: Pull từ PC về -> Gộp 2 chiều -> Push bản gộp lên lại PC
                        var pullRes2 = window.AndroidBridge.syncWithWindowsServer(hostPort, "pull", "");
                        if (pullRes2 && pullRes2.indexOf("OK:") === 0) {
                            try {
                                var remoteB = JSON.parse(pullRes2.slice(3));
                                var merged = mergeTwoWayBundle(localBundle, remoteB);
                                applyFullBundleToApp(merged);
                                var finalBundle = getCurrentFullBundle("Samsung Galaxy S24 FE (Merged)");
                                window.AndroidBridge.syncWithWindowsServer(hostPort, "push", JSON.stringify(finalBundle));
                                cfg.lastSyncTime = finalBundle.syncTime;
                                savePcSyncConfig(cfg);
                                showSyncBanner("✅ Đã Đồng Bộ Gộp 2 Chiều thành công! (" + merged.db.tickets.length + " phiếu cân & " + merged.seasonDb.expenses.length + " khoản chi phí mùa vụ)", false);
                                core.showToast("✅ Đồng bộ 2 chiều S24 FE ⇄ Windows hoàn tất!");
                            } catch (e) {
                                showSyncBanner("❌ Lỗi gộp dữ liệu: " + e.message, true);
                            }
                        } else {
                            showSyncBanner("❌ Không thể kết nối tới Máy tính (" + core.escapeHtml(pullRes2) + "). Hãy kiểm tra địa chỉ IP!", true);
                        }
                    }
                }, 50);
                return;
            }

            // Fallback qua HTTP fetch (khi chạy trên trình duyệt hoặc Windows App)
            var cleanUrl = "http://" + hostPort.replace(/^https?:\/\//, "").replace(/\/$/, "") + "/api/sync";
            fetch(cleanUrl)
                .then(function (r) { return r.json(); })
                .then(function (remoteB) {
                    var merged = mode === "pull" ? remoteB : (mode === "push" ? localBundle : mergeTwoWayBundle(localBundle, remoteB));
                    applyFullBundleToApp(merged);
                    return fetch(cleanUrl, {
                        method: "POST",
                        headers: { "Content-Type": "application/json; charset=UTF-8" },
                        body: JSON.stringify(getCurrentFullBundle())
                    });
                })
                .then(function () {
                    showSyncBanner("✅ Đã đồng bộ 2 chiều với Máy tính Windows thành công!", false);
                    core.showToast("✅ Đã đồng bộ thành công!");
                })
                .catch(function (err) {
                    showSyncBanner("❌ Lỗi kết nối: " + err.message, true);
                });
        };

        // Tự động bắn dữ liệu sang máy tính Windows (Live Sync) mỗi khi lưu dữ liệu trên S24 FE
        var origSaveDb = core.saveDb;
        core.saveDb = function () {
            origSaveDb();
            if (isWindowsDesktopHost) {
                // Nếu đang thao tác trên App Windows 10/11 -> Lưu thẳng xuống ổ cứng PC qua API nội bộ
                try {
                    fetch("/api/sync", {
                        method: "POST",
                        headers: { "Content-Type": "application/json; charset=UTF-8" },
                        body: JSON.stringify(getCurrentFullBundle("Windows 10/11 PC"))
                    }).then(function (r) { return r.json(); }).then(function (d) {
                        if (d && d.revision) lastKnownServerRevision = d.revision;
                    }).catch(function () {});
                } catch (e) {}
            } else {
                // Nếu đang thao tác trên Samsung Galaxy S24 FE và đã cấu hình IP + bật Live Sync
                var cfg = getPcSyncConfig();
                if (cfg.liveSync && cfg.hostPort && window.AndroidBridge && typeof window.AndroidBridge.syncWithWindowsServer === "function") {
                    clearTimeout(window._liveSyncDebounce);
                    window._liveSyncDebounce = setTimeout(function () {
                        try {
                            window.AndroidBridge.syncWithWindowsServer(cfg.hostPort, "push", JSON.stringify(getCurrentFullBundle("Samsung Galaxy S24 FE")));
                        } catch (e) {}
                    }, 450);
                }
            }
        };

        // Nếu đang chạy trên App Windows 10/11: Khởi tạo thanh trạng thái Desktop & Lắng nghe dữ liệu từ S24 FE theo thời gian thực
        if (isWindowsDesktopHost) {
            document.body.classList.add("windows-desktop-mode");
            fetch("/api/sync")
                .then(function (r) { return r.json(); })
                .then(function (serverBundle) {
                    if (serverBundle && serverBundle.db && Array.isArray(serverBundle.db.groups)) {
                        applyFullBundleToApp(serverBundle);
                    }
                    if (serverBundle && serverBundle.revision) {
                        lastKnownServerRevision = serverBundle.revision;
                    }
                })
                .catch(function () {});

            // Kiểm tra cập nhật thời gian thực từ điện thoại Samsung Galaxy S24 FE mỗi 1.8 giây
            setInterval(function () {
                fetch("/api/ping")
                    .then(function (r) { return r.json(); })
                    .then(function (info) {
                        var bannerEl = document.getElementById("winDesktopSyncBar");
                        if (!bannerEl) {
                            bannerEl = document.createElement("div");
                            bannerEl.id = "winDesktopSyncBar";
                            bannerEl.className = "win-desktop-sync-bar";
                            document.body.insertBefore(bannerEl, document.body.firstChild);
                        }
                        bannerEl.innerHTML =
                            '<div class="win-bar-left">' +
                            '  <span class="win-badge">💻 WINDOWS 10/11 APP</span>' +
                            '  <span>Địa chỉ nhập trên Samsung S24 FE: <b style="color:#FFF176;">' + core.escapeHtml(info.lanIp || "127.0.0.1") + ':' + (info.port || 8686) + '</b></span>' +
                            '</div>' +
                            '<div class="win-bar-right">' +
                            '  <span>🔄 Trạng thái: <b>' + core.escapeHtml(info.lastDevice || "Sẵn sàng đồng bộ") + ' (' + core.escapeHtml(info.lastSyncTime || "Live") + ')</b></span>' +
                            '  <button class="win-bar-btn" onclick="App.openExportAllExcelModal()">📊 Xuất Excel (.xlsx)</button>' +
                            '  <button class="win-bar-btn" onclick="App.openSeasonManager(null, \'overview\')">🌾 Quản lý mùa vụ</button>' +
                            '</div>';

                        if (info.revision && info.revision > lastKnownServerRevision) {
                            lastKnownServerRevision = info.revision;
                            fetch("/api/sync")
                                .then(function (r2) { return r2.json(); })
                                .then(function (newBundle) {
                                    applyFullBundleToApp(newBundle);
                                    core.showToast("📲 Đã nhận đồng bộ mới từ " + (newBundle.sourceDevice || "Samsung Galaxy S24 FE") + "!");
                                });
                        }
                    })
                    .catch(function () {});
            }, 1800);
        }

        // Hỗ trợ nút Back cứng của điện thoại khi đang ở màn hình Quản Lý Mùa Vụ
        var prevBack = window.handleAndroidBack;
        window.handleAndroidBack = function () {
            var dlg = document.getElementById("dialogModal");
            if (dlg && dlg.classList.contains("show")) {
                core.closeDialog();
                return "HANDLED";
            }
            if (core.getScreen() === "season") {
                core.renderHomeScreen();
                return "HANDLED";
            }
            return prevBack ? prevBack() : "EXIT";
        };
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", attachSeasonManager);
    } else {
        attachSeasonManager();
    }
})();
