using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Windows.Forms;

namespace SoCanLuaWindows
{
    public class MainForm : Form
    {
        private TcpListener tcpServer;
        private Thread serverThread;
        private volatile bool isRunning = true;
        private int serverPort = 8686;
        private string baseDir;
        private string assetsDir;
        private string syncFilePath;
        private int currentRevision = 1;
        private string lastDevice = "Khởi tạo trên Windows 10/11";
        private string lastSyncTime = DateTime.Now.ToString("HH:mm:ss dd/MM/yyyy");
        private readonly object syncLock = new object();

        private Label lblIpAddress;
        private Label lblSyncStatus;
        private TextBox txtLog;

        public MainForm()
        {
            baseDir = AppDomain.CurrentDomain.BaseDirectory;
            assetsDir = Path.Combine(baseDir, "android_app", "src", "main", "assets");
            if (!Directory.Exists(assetsDir))
            {
                // Fallback nếu chạy từ thư mục con
                string parentDir = Path.GetFullPath(Path.Combine(baseDir, ".."));
                if (Directory.Exists(Path.Combine(parentDir, "android_app", "src", "main", "assets")))
                {
                    baseDir = parentDir;
                    assetsDir = Path.Combine(baseDir, "android_app", "src", "main", "assets");
                }
            }
            syncFilePath = Path.Combine(baseDir, "SoCanLua_DuLieu_DongBo.json");

            InitializeGui();
            StartSyncServer();

            // Tự động mở cửa sổ ứng dụng Sổ Cân Lúa 2.0 (Chế độ App Desktop) sau 400ms
            System.Windows.Forms.Timer launchTimer = new System.Windows.Forms.Timer();
            launchTimer.Interval = 400;
            launchTimer.Tick += delegate
            {
                launchTimer.Stop();
                OpenDesktopAppWindow();
            };
            launchTimer.Start();
        }

        private void InitializeGui()
        {
            this.Text = "Sổ Cân Lúa 2.0 - Windows 10/11 & Đồng Bộ Samsung Galaxy S24 FE";
            this.Size = new Size(720, 540);
            this.MinimumSize = new Size(660, 480);
            this.StartPosition = FormStartPosition.CenterScreen;
            this.BackColor = Color.FromArgb(240, 243, 247);
            this.Font = new Font("Segoe UI", 9.5f, FontStyle.Regular);

            // Header Panel
            Panel headerPanel = new Panel();
            headerPanel.Dock = DockStyle.Top;
            headerPanel.Height = 76;
            headerPanel.BackColor = Color.FromArgb(21, 128, 216);
            headerPanel.Padding = new Padding(18, 12, 18, 12);

            Label lblTitle = new Label();
            lblTitle.Text = "🌾 SỔ CÂN LÚA 2.0 — BẢN WINDOWS 10 / 11";
            lblTitle.ForeColor = Color.White;
            lblTitle.Font = new Font("Segoe UI", 15f, FontStyle.Bold);
            lblTitle.AutoSize = true;
            lblTitle.Location = new Point(18, 12);

            Label lblSub = new Label();
            lblSub.Text = "Đồng bộ 2 chiều thời gian thực với điện thoại Samsung Galaxy S24 FE (Cân lúa • Mùa vụ • Xuất Excel • Bảo mật)";
            lblSub.ForeColor = Color.FromArgb(227, 242, 253);
            lblSub.Font = new Font("Segoe UI", 9.5f, FontStyle.Regular);
            lblSub.AutoSize = true;
            lblSub.Location = new Point(20, 44);

            headerPanel.Controls.Add(lblTitle);
            headerPanel.Controls.Add(lblSub);

            // Info Card Panel
            Panel infoCard = new Panel();
            infoCard.BackColor = Color.White;
            infoCard.Location = new Point(18, 90);
            infoCard.Size = new Size(668, 128);
            infoCard.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            infoCard.BorderStyle = BorderStyle.FixedSingle;

            Label lblIpCaption = new Label();
            lblIpCaption.Text = "📡 Địa chỉ kết nối trên Samsung Galaxy S24 FE (cùng mạng Wi-Fi):";
            lblIpCaption.Font = new Font("Segoe UI", 10f, FontStyle.Bold);
            lblIpCaption.ForeColor = Color.FromArgb(9, 70, 121);
            lblIpCaption.AutoSize = true;
            lblIpCaption.Location = new Point(14, 12);

            lblIpAddress = new Label();
            lblIpAddress.Text = GetLocalLanIp() + ":" + serverPort;
            lblIpAddress.Font = new Font("Consolas", 18f, FontStyle.Bold);
            lblIpAddress.ForeColor = Color.FromArgb(230, 74, 25);
            lblIpAddress.AutoSize = true;
            lblIpAddress.Location = new Point(14, 36);

            lblSyncStatus = new Label();
            lblSyncStatus.Text = "🔄 Trạng thái: Đang lắng nghe đồng bộ 2 chiều (Cổng " + serverPort + ") • File dữ liệu: SoCanLua_DuLieu_DongBo.json";
            lblSyncStatus.Font = new Font("Segoe UI", 9.5f, FontStyle.Regular);
            lblSyncStatus.ForeColor = Color.FromArgb(27, 94, 32);
            lblSyncStatus.AutoSize = true;
            lblSyncStatus.Location = new Point(14, 74);

            Label lblHint = new Label();
            lblHint.Text = "💡 Hướng dẫn: Trên điện thoại Samsung S24 FE, bấm nút [💻 Đồng bộ Windows] -> Bấm [🔍 Tìm PC] -> Bấm [🔄 Đồng bộ Gộp 2 Chiều].";
            lblHint.Font = new Font("Segoe UI", 8.8f, FontStyle.Italic);
            lblHint.ForeColor = Color.FromArgb(84, 110, 122);
            lblHint.AutoSize = true;
            lblHint.Location = new Point(14, 98);

            infoCard.Controls.Add(lblIpCaption);
            infoCard.Controls.Add(lblIpAddress);
            infoCard.Controls.Add(lblSyncStatus);
            infoCard.Controls.Add(lblHint);

            // Action Buttons Panel
            FlowLayoutPanel btnPanel = new FlowLayoutPanel();
            btnPanel.Location = new Point(18, 228);
            btnPanel.Size = new Size(668, 48);
            btnPanel.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;

            Button btnOpenApp = CreateButton("🖥️ Mở Sổ Cân Lúa 2.0 (Giao diện App)", Color.FromArgb(21, 128, 216), 245);
            btnOpenApp.Click += delegate { OpenDesktopAppWindow(); };

            Button btnOpenFolder = CreateButton("📂 Mở Thư Mục Dự Án & Excel", Color.FromArgb(29, 111, 66), 210);
            btnOpenFolder.Click += delegate { Process.Start("explorer.exe", "\"" + baseDir + "\""); };

            Button btnRefreshIp = CreateButton("🔄 Kiểm tra lại IP Wi-Fi", Color.FromArgb(9, 70, 121), 190);
            btnRefreshIp.Click += delegate
            {
                string ip = GetLocalLanIp();
                lblIpAddress.Text = ip + ":" + serverPort;
                AppendLog("Đã làm mới địa chỉ IP LAN: " + ip + ":" + serverPort);
            };

            btnPanel.Controls.Add(btnOpenApp);
            btnPanel.Controls.Add(btnOpenFolder);
            btnPanel.Controls.Add(btnRefreshIp);

            // Log Box
            Label lblLogTitle = new Label();
            lblLogTitle.Text = "📋 Nhật ký hoạt động & Đồng bộ thời gian thực (Samsung S24 FE ⇄ Windows 10/11):";
            lblLogTitle.Font = new Font("Segoe UI", 9.5f, FontStyle.Bold);
            lblLogTitle.ForeColor = Color.FromArgb(55, 71, 79);
            lblLogTitle.AutoSize = true;
            lblLogTitle.Location = new Point(18, 282);

            txtLog = new TextBox();
            txtLog.Multiline = true;
            txtLog.ReadOnly = true;
            txtLog.ScrollBars = ScrollBars.Vertical;
            txtLog.BackColor = Color.FromArgb(250, 252, 255);
            txtLog.ForeColor = Color.FromArgb(38, 50, 56);
            txtLog.Font = new Font("Consolas", 9.5f);
            txtLog.Location = new Point(18, 306);
            txtLog.Size = new Size(668, 178);
            txtLog.Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right;

            this.Controls.Add(headerPanel);
            this.Controls.Add(infoCard);
            this.Controls.Add(btnPanel);
            this.Controls.Add(lblLogTitle);
            this.Controls.Add(txtLog);

            this.FormClosing += delegate
            {
                isRunning = false;
                try { if (tcpServer != null) tcpServer.Stop(); } catch { }
            };
        }

        private Button CreateButton(string text, Color bg, int width)
        {
            Button btn = new Button();
            btn.Text = text;
            btn.Size = new Size(width, 40);
            btn.BackColor = bg;
            btn.ForeColor = Color.White;
            btn.FlatStyle = FlatStyle.Flat;
            btn.FlatAppearance.BorderSize = 0;
            btn.Font = new Font("Segoe UI", 9.5f, FontStyle.Bold);
            btn.Cursor = Cursors.Hand;
            btn.Margin = new Padding(0, 0, 10, 0);
            return btn;
        }

        private void AppendLog(string message)
        {
            if (this.InvokeRequired)
            {
                this.BeginInvoke(new Action<string>(AppendLog), message);
                return;
            }
            string line = "[" + DateTime.Now.ToString("HH:mm:ss") + "] " + message + Environment.NewLine;
            txtLog.AppendText(line);
        }

        private void OpenDesktopAppWindow()
        {
            string url = "http://127.0.0.1:" + serverPort + "/index.html";
            try
            {
                string[] edgePaths = new string[]
                {
                    @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
                    @"C:\Program Files\Microsoft\Edge\Application\msedge.exe"
                };
                foreach (string ep in edgePaths)
                {
                    if (File.Exists(ep))
                    {
                        Process.Start(ep, "--app=" + url + " --window-size=1100,820");
                        AppendLog("Đã mở cửa sổ ứng dụng Sổ Cân Lúa 2.0 (Chế độ App Windows 10/11).");
                        return;
                    }
                }
                Process.Start(url);
                AppendLog("Đã mở giao diện Sổ Cân Lúa 2.0 tại: " + url);
            }
            catch (Exception ex)
            {
                AppendLog("Lỗi khi mở giao diện: " + ex.Message);
            }
        }

        private string GetLocalLanIp()
        {
            try
            {
                foreach (NetworkInterface ni in NetworkInterface.GetAllNetworkInterfaces())
                {
                    if (ni.OperationalStatus != OperationalStatus.Up || ni.NetworkInterfaceType == NetworkInterfaceType.Loopback)
                        continue;
                    foreach (UnicastIPAddressInformation ip in ni.GetIPProperties().UnicastAddresses)
                    {
                        if (ip.Address.AddressFamily == AddressFamily.InterNetwork)
                        {
                            string s = ip.Address.ToString();
                            if (s.StartsWith("192.168.") || s.StartsWith("10.") || s.StartsWith("172."))
                                return s;
                        }
                    }
                }
            }
            catch { }
            return "127.0.0.1";
        }

        private void StartSyncServer()
        {
            serverThread = new Thread(delegate ()
            {
                try
                {
                    tcpServer = new TcpListener(IPAddress.Any, serverPort);
                    tcpServer.Start();
                    AppendLog("✅ Đã khởi động Máy chủ Đồng bộ 2 chiều tại: http://" + GetLocalLanIp() + ":" + serverPort);
                    AppendLog("📱 Sẵn sàng đồng bộ với điện thoại Samsung Galaxy S24 FE!");

                    while (isRunning)
                    {
                        TcpClient client = tcpServer.AcceptTcpClient();
                        ThreadPool.QueueUserWorkItem(HandleClientRequest, client);
                    }
                }
                catch (Exception ex)
                {
                    if (isRunning)
                    {
                        AppendLog("⚠️ Cảnh báo cổng " + serverPort + ": " + ex.Message);
                    }
                }
            });
            serverThread.IsBackground = true;
            serverThread.Start();
        }

        private void HandleClientRequest(object obj)
        {
            TcpClient client = (TcpClient)obj;
            try
            {
                client.ReceiveTimeout = 5000;
                client.SendTimeout = 5000;
                NetworkStream stream = client.GetStream();

                // Đọc HTTP Header
                List<byte> headerBytes = new List<byte>();
                int b;
                while ((b = stream.ReadByte()) != -1)
                {
                    headerBytes.Add((byte)b);
                    int count = headerBytes.Count;
                    if (count >= 4 &&
                        headerBytes[count - 4] == '\r' &&
                        headerBytes[count - 3] == '\n' &&
                        headerBytes[count - 2] == '\r' &&
                        headerBytes[count - 1] == '\n')
                    {
                        break;
                    }
                    if (count > 32768) break;
                }

                string headerStr = Encoding.UTF8.GetString(headerBytes.ToArray());
                if (string.IsNullOrEmpty(headerStr))
                {
                    client.Close();
                    return;
                }

                string[] lines = headerStr.Split(new string[] { "\r\n" }, StringSplitOptions.None);
                string[] reqParts = lines[0].Split(' ');
                if (reqParts.Length < 2)
                {
                    client.Close();
                    return;
                }

                string method = reqParts[0].ToUpperInvariant();
                string rawPath = reqParts[1];
                int qIdx = rawPath.IndexOf('?');
                string path = qIdx >= 0 ? rawPath.Substring(0, qIdx) : rawPath;

                int contentLength = 0;
                foreach (string line in lines)
                {
                    if (line.StartsWith("Content-Length:", StringComparison.OrdinalIgnoreCase))
                    {
                        int.TryParse(line.Substring(15).Trim(), out contentLength);
                    }
                }

                byte[] bodyBytes = new byte[contentLength];
                int totalRead = 0;
                while (totalRead < contentLength)
                {
                    int r = stream.Read(bodyBytes, totalRead, contentLength - totalRead);
                    if (r <= 0) break;
                    totalRead += r;
                }
                string bodyStr = contentLength > 0 ? Encoding.UTF8.GetString(bodyBytes, 0, totalRead) : "";

                if (method == "OPTIONS")
                {
                    WriteHttpResponse(stream, "200 OK", "text/plain", new byte[0]);
                    client.Close();
                    return;
                }

                // 1. API Ping (Dùng để điện thoại Samsung Galaxy S24 FE tự động dò tìm IP máy tính Windows)
                if (path.Equals("/api/ping", StringComparison.OrdinalIgnoreCase))
                {
                    string lanIp = GetLocalLanIp();
                    string json = "{\"app\":\"SOCANLUA_PC\",\"hostname\":\"" + JsonEscape(Environment.MachineName) + "\",\"lanIp\":\"" + lanIp + "\",\"port\":" + serverPort + ",\"revision\":" + currentRevision + ",\"lastDevice\":\"" + JsonEscape(lastDevice) + "\",\"lastSyncTime\":\"" + JsonEscape(lastSyncTime) + "\"}";
                    WriteHttpResponse(stream, "200 OK", "application/json; charset=UTF-8", Encoding.UTF8.GetBytes(json));
                    client.Close();
                    return;
                }

                // 2. API Đồng bộ 2 chiều (/api/sync)
                if (path.Equals("/api/sync", StringComparison.OrdinalIgnoreCase))
                {
                    if (method == "GET")
                    {
                        string savedJson = "{}";
                        lock (syncLock)
                        {
                            if (File.Exists(syncFilePath))
                            {
                                savedJson = File.ReadAllText(syncFilePath, Encoding.UTF8);
                            }
                        }
                        AppendLog("📥 Thiết bị đã tải dữ liệu đồng bộ từ máy tính Windows.");
                        WriteHttpResponse(stream, "200 OK", "application/json; charset=UTF-8", Encoding.UTF8.GetBytes(savedJson));
                    }
                    else if (method == "POST")
                    {
                        lock (syncLock)
                        {
                            if (!string.IsNullOrWhiteSpace(bodyStr))
                            {
                                File.WriteAllText(syncFilePath, bodyStr, Encoding.UTF8);
                                currentRevision++;
                                lastSyncTime = DateTime.Now.ToString("HH:mm:ss dd/MM/yyyy");
                                if (bodyStr.Contains("Samsung Galaxy S24 FE"))
                                {
                                    lastDevice = "Samsung Galaxy S24 FE";
                                    AppendLog("📲 [ĐỒNG BỘ TỪ S24 FE] Đã nhận & lưu dữ liệu mới từ Samsung Galaxy S24 FE (Bản sửa đổi #" + currentRevision + ")");
                                }
                                else
                                {
                                    lastDevice = "Windows 10/11 PC";
                                    AppendLog("💻 [LƯU TRÊN PC] Đã cập nhật dữ liệu vào SoCanLua_DuLieu_DongBo.json (#" + currentRevision + ")");
                                }
                            }
                        }
                        UpdateStatusLabel();
                        string resp = "{\"status\":\"OK\",\"revision\":" + currentRevision + "}";
                        WriteHttpResponse(stream, "200 OK", "application/json; charset=UTF-8", Encoding.UTF8.GetBytes(resp));
                    }
                    client.Close();
                    return;
                }

                // 3. API Xuất Excel trên Windows (/api/export-excel)
                if (path.Equals("/api/export-excel", StringComparison.OrdinalIgnoreCase) && method == "POST")
                {
                    string excelDir = Path.Combine(baseDir, "Excel_Xuat");
                    if (!Directory.Exists(excelDir)) Directory.CreateDirectory(excelDir);
                    string fileName = "SoCanLua_Export_" + DateTime.Now.ToString("yyyyMMdd_HHmmss") + ".xls";
                    string savedPath = Path.Combine(excelDir, fileName);
                    File.WriteAllText(savedPath, bodyStr, Encoding.UTF8);
                    AppendLog("📊 Đã xuất báo cáo Excel tại: " + savedPath);
                    string resp = "{\"status\":\"OK\",\"savedPath\":\"" + JsonEscape(savedPath) + "\"}";
                    WriteHttpResponse(stream, "200 OK", "application/json; charset=UTF-8", Encoding.UTF8.GetBytes(resp));
                    client.Close();
                    return;
                }

                // 4. Phục vụ các file giao diện gốc (index.html, styles.css, data.js, app.js, video_features.js, season_manager.js)
                if (path == "/" || string.IsNullOrEmpty(path)) path = "/index.html";
                string safeRel = path.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
                string fullAssetPath = Path.Combine(assetsDir, safeRel);

                if (File.Exists(fullAssetPath))
                {
                    byte[] fileBytes = File.ReadAllBytes(fullAssetPath);
                    string mime = "text/plain; charset=UTF-8";
                    if (fullAssetPath.EndsWith(".html", StringComparison.OrdinalIgnoreCase)) mime = "text/html; charset=UTF-8";
                    else if (fullAssetPath.EndsWith(".css", StringComparison.OrdinalIgnoreCase)) mime = "text/css; charset=UTF-8";
                    else if (fullAssetPath.EndsWith(".js", StringComparison.OrdinalIgnoreCase)) mime = "application/javascript; charset=UTF-8";
                    WriteHttpResponse(stream, "200 OK", mime, fileBytes);
                }
                else
                {
                    byte[] notFound = Encoding.UTF8.GetBytes("404 Not Found: " + path);
                    WriteHttpResponse(stream, "404 Not Found", "text/plain; charset=UTF-8", notFound);
                }
            }
            catch { }
            finally
            {
                try { client.Close(); } catch { }
            }
        }

        private void UpdateStatusLabel()
        {
            if (this.InvokeRequired)
            {
                this.BeginInvoke(new Action(UpdateStatusLabel));
                return;
            }
            lblSyncStatus.Text = "✅ Đồng bộ mới nhất từ: " + lastDevice + " lúc " + lastSyncTime + " (Revision #" + currentRevision + ")";
        }

        private void WriteHttpResponse(NetworkStream stream, string status, string contentType, byte[] body)
        {
            StringBuilder sb = new StringBuilder();
            sb.Append("HTTP/1.1 ").Append(status).Append("\r\n");
            sb.Append("Content-Type: ").Append(contentType).Append("\r\n");
            sb.Append("Content-Length: ").Append(body.Length).Append("\r\n");
            sb.Append("Access-Control-Allow-Origin: *\r\n");
            sb.Append("Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n");
            sb.Append("Access-Control-Allow-Headers: Content-Type\r\n");
            sb.Append("Cache-Control: no-store, no-cache, must-revalidate\r\n");
            sb.Append("Connection: close\r\n\r\n");

            byte[] headerBytes = Encoding.UTF8.GetBytes(sb.ToString());
            stream.Write(headerBytes, 0, headerBytes.Length);
            if (body.Length > 0)
            {
                stream.Write(body, 0, body.Length);
            }
            stream.Flush();
        }

        private string JsonEscape(string s)
        {
            if (string.IsNullOrEmpty(s)) return "";
            return s.Replace("\\", "\\\\").Replace("\"", "\\\"");
        }

        [STAThread]
        public static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new MainForm());
        }
    }
}
