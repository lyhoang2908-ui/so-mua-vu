package vn.canlua.s24fe;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.media.AudioManager;
import android.media.ToneGenerator;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.view.KeyEvent;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Enumeration;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

public class MainActivity extends Activity {

    private WebView webView;
    private TextToSpeech tts;
    private boolean ttsReady = false;
    private static final String DB_FILE_NAME = "socanlua_s24fe_db.json";

    // Cấu hình Lớp Bảo Mật APK (SHA-256 + Khóa theo Mã Phần Cứng Thiết Bị ANDROID_ID)
    private static final String SEC_PREFS = "socanlua_apk_security_v2";
    private static final String SALT_PREFIX = "SCL2_SALT_2026::";
    // Mã băm SHA-256 của mật khẩu gốc đã cài đặt (không lưu mật khẩu dạng văn bản thuần trong mã nguồn)
    private static final String DEFAULT_PWD_HASH = "8c0ba590c5a43d2985c1144f2171aed619e0be508d5086ed5fa4b6eca399cecc";
    private boolean sessionUnlocked = false;

    private String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : digest) {
                sb.append(String.format(Locale.ROOT, "%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }

    private String getHardwareDeviceSignature() {
        String androidId = "";
        try {
            androidId = Settings.Secure.getString(getContentResolver(), Settings.Secure.ANDROID_ID);
        } catch (Exception ignored) {
        }
        if (androidId == null) androidId = "UNKNOWN_ID";
        return androidId + "|" + Build.MANUFACTURER + "|" + Build.MODEL + "|" + Build.BOARD;
    }

    private String getReadableDeviceCode() {
        String h = sha256Hex("DEV_CODE::" + getHardwareDeviceSignature()).toUpperCase(Locale.ROOT);
        if (h.length() >= 8) {
            return "SCL-" + h.substring(0, 4) + "-" + h.substring(4, 8);
        }
        return "SCL-S24FE";
    }

    private String getActivePasswordHash() {
        SharedPreferences prefs = getSharedPreferences(SEC_PREFS, Context.MODE_PRIVATE);
        String customHash = prefs.getString("custom_pwd_hash", "");
        if (customHash != null && customHash.length() == 64) {
            return customHash;
        }
        return DEFAULT_PWD_HASH;
    }

    private String computeExpectedDeviceToken(String pwdHash) {
        return sha256Hex(SALT_PREFIX + "DEVICE_BIND::" + getHardwareDeviceSignature() + "::" + pwdHash);
    }

    private void initSecuritySessionState() {
        SharedPreferences prefs = getSharedPreferences(SEC_PREFS, Context.MODE_PRIVATE);
        boolean lockEveryLaunch = prefs.getBoolean("lock_every_launch", false);
        String savedToken = prefs.getString("activated_device_token", "");
        String expectedToken = computeExpectedDeviceToken(getActivePasswordHash());
        boolean deviceActivated = (!expectedToken.isEmpty() && expectedToken.equals(savedToken));
        // Nếu thiết bị mới chưa từng kích hoạt HOẶC bật chế độ khóa mỗi lần mở app -> Khóa!
        sessionUnlocked = deviceActivated && !lockEveryLaunch;
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        initSecuritySessionState();

        // Configure status bar and navigation bar for Samsung Galaxy S24 FE
        Window window = getWindow();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            window.clearFlags(WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS);
            window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
            window.setStatusBarColor(Color.parseColor("#1580D8"));
            window.setNavigationBarColor(Color.parseColor("#1580D8"));
        }

        // Initialize Vietnamese Text-To-Speech for reading money amounts
        tts = new TextToSpeech(this, new TextToSpeech.OnInitListener() {
            @Override
            public void onInit(int status) {
                if (status == TextToSpeech.SUCCESS) {
                    int result = tts.setLanguage(new Locale("vi", "VN"));
                    ttsReady = (result != TextToSpeech.LANG_MISSING_DATA && result != TextToSpeech.LANG_NOT_SUPPORTED);
                }
            }
        });

        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.JELLY_BEAN) {
            settings.setAllowFileAccessFromFileURLs(true);
            settings.setAllowUniversalAccessFromFileURLs(true);
        }
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setTextZoom(100);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);

        webView.setWebViewClient(new WebViewClient());
        webView.setWebChromeClient(new WebChromeClient());
        webView.addJavascriptInterface(new AndroidBridge(this), "AndroidBridge");

        setContentView(webView);
        webView.loadUrl("file:///android_asset/index.html");
    }

    public class AndroidBridge {
        private final Context context;

        AndroidBridge(Context context) {
            this.context = context;
        }

        // ==================== CÁC HÀM BẢO MẬT KHI CÀI APK TRÊN MÁY KHÁC ====================
        @JavascriptInterface
        public String getSecurityStateJson() {
            try {
                SharedPreferences prefs = getSharedPreferences(SEC_PREFS, Context.MODE_PRIVATE);
                boolean lockEveryLaunch = prefs.getBoolean("lock_every_launch", false);
                int failedAttempts = prefs.getInt("failed_attempts", 0);
                long lockoutUntil = prefs.getLong("lockout_until", 0L);
                long now = System.currentTimeMillis();
                long remainingSec = lockoutUntil > now ? ((lockoutUntil - now + 999L) / 1000L) : 0L;

                String savedToken = prefs.getString("activated_device_token", "");
                String expectedToken = computeExpectedDeviceToken(getActivePasswordHash());
                boolean deviceActivated = (!expectedToken.isEmpty() && expectedToken.equals(savedToken));

                JSONObject obj = new JSONObject();
                obj.put("unlocked", sessionUnlocked && deviceActivated);
                obj.put("deviceActivated", deviceActivated);
                obj.put("lockEveryLaunch", lockEveryLaunch);
                obj.put("deviceModel", Build.MANUFACTURER + " " + Build.MODEL);
                obj.put("deviceCode", getReadableDeviceCode());
                obj.put("failedAttempts", failedAttempts);
                obj.put("lockoutRemainingSec", remainingSec);
                return obj.toString();
            } catch (Exception e) {
                return "{\"unlocked\":false}";
            }
        }

        @JavascriptInterface
        public String verifySecurityPassword(String inputPassword) {
            try {
                SharedPreferences prefs = getSharedPreferences(SEC_PREFS, Context.MODE_PRIVATE);
                long lockoutUntil = prefs.getLong("lockout_until", 0L);
                long now = System.currentTimeMillis();
                if (lockoutUntil > now) {
                    long remSec = (lockoutUntil - now + 999L) / 1000L;
                    vibrate(60);
                    return "LOCKED_OUT:" + remSec;
                }

                String candidate = (inputPassword == null) ? "" : inputPassword;
                String candidateHash = sha256Hex(SALT_PREFIX + candidate);
                String activeHash = getActivePasswordHash();

                if (!activeHash.isEmpty() && activeHash.equalsIgnoreCase(candidateHash)) {
                    String deviceToken = computeExpectedDeviceToken(activeHash);
                    prefs.edit()
                            .putString("activated_device_token", deviceToken)
                            .putInt("failed_attempts", 0)
                            .putLong("lockout_until", 0L)
                            .apply();
                    sessionUnlocked = true;
                    vibrate(25);
                    return "OK";
                } else {
                    int fails = prefs.getInt("failed_attempts", 0) + 1;
                    SharedPreferences.Editor editor = prefs.edit().putInt("failed_attempts", fails);
                    if (fails >= 5) {
                        long lockUntil = now + 60000L; // Khóa 60 giây nếu nhập sai 5 lần liên tiếp
                        editor.putLong("lockout_until", lockUntil);
                        editor.apply();
                        vibrate(120);
                        return "LOCKED_OUT:60";
                    }
                    editor.apply();
                    vibrate(80);
                    return "WRONG:" + fails;
                }
            } catch (Exception e) {
                return "ERR:" + e.getMessage();
            }
        }

        @JavascriptInterface
        public String changeSecurityPassword(String oldPassword, String newPassword) {
            try {
                if (!sessionUnlocked) {
                    return "ERR_LOCKED";
                }
                String oldCand = (oldPassword == null) ? "" : oldPassword;
                String oldHash = sha256Hex(SALT_PREFIX + oldCand);
                String activeHash = getActivePasswordHash();
                if (!activeHash.equalsIgnoreCase(oldHash)) {
                    vibrate(60);
                    return "ERR_OLD_WRONG";
                }
                if (newPassword == null || newPassword.length() < 4) {
                    return "ERR_TOO_SHORT";
                }
                String newHash = sha256Hex(SALT_PREFIX + newPassword);
                String newDeviceToken = computeExpectedDeviceToken(newHash);
                SharedPreferences prefs = getSharedPreferences(SEC_PREFS, Context.MODE_PRIVATE);
                prefs.edit()
                        .putString("custom_pwd_hash", newHash)
                        .putString("activated_device_token", newDeviceToken)
                        .putInt("failed_attempts", 0)
                        .putLong("lockout_until", 0L)
                        .apply();
                vibrate(25);
                return "OK";
            } catch (Exception e) {
                return "ERR:" + e.getMessage();
            }
        }

        @JavascriptInterface
        public String setLockEveryLaunch(boolean enabled) {
            if (!sessionUnlocked) return "ERR_LOCKED";
            SharedPreferences prefs = getSharedPreferences(SEC_PREFS, Context.MODE_PRIVATE);
            prefs.edit().putBoolean("lock_every_launch", enabled).apply();
            return "OK";
        }

        @JavascriptInterface
        public String lockDeviceNow(boolean revokeDeviceActivation) {
            sessionUnlocked = false;
            if (revokeDeviceActivation) {
                SharedPreferences prefs = getSharedPreferences(SEC_PREFS, Context.MODE_PRIVATE);
                prefs.edit().remove("activated_device_token").apply();
            }
            vibrate(30);
            return "OK";
        }

        // ==================== ĐỒNG BỘ 2 CHIỀU VỚI APP WINDOWS 10 / 11 ====================
        @JavascriptInterface
        public String getDeviceLanIp() {
            try {
                Enumeration<NetworkInterface> interfaces = NetworkInterface.getNetworkInterfaces();
                while (interfaces.hasMoreElements()) {
                    NetworkInterface nif = interfaces.nextElement();
                    if (nif.isLoopback() || !nif.isUp()) continue;
                    Enumeration<InetAddress> addrs = nif.getInetAddresses();
                    while (addrs.hasMoreElements()) {
                        InetAddress addr = addrs.nextElement();
                        if (addr instanceof Inet4Address && !addr.isLoopbackAddress()) {
                            String ip = addr.getHostAddress();
                            if (ip != null && (ip.startsWith("192.168.") || ip.startsWith("10.") || ip.startsWith("172."))) {
                                return ip;
                            }
                        }
                    }
                }
            } catch (Exception ignored) {
            }
            return "";
        }

        @JavascriptInterface
        public String discoverWindowsPcServer(final int port) {
            String myIp = getDeviceLanIp();
            if (myIp == null || myIp.isEmpty() || !myIp.contains(".")) {
                return "ERR:NO_WIFI";
            }
            final String prefix = myIp.substring(0, myIp.lastIndexOf('.') + 1);
            final int targetPort = port > 0 ? port : 8686;

            ExecutorService pool = Executors.newFixedThreadPool(36);
            List<Future<String>> futures = new ArrayList<>();

            for (int i = 1; i <= 254; i++) {
                final String candidateIp = prefix + i;
                futures.add(pool.submit(new Callable<String>() {
                    @Override
                    public String call() {
                        HttpURLConnection conn = null;
                        try {
                            URL url = new URL("http://" + candidateIp + ":" + targetPort + "/api/ping");
                            conn = (HttpURLConnection) url.openConnection();
                            conn.setConnectTimeout(260);
                            conn.setReadTimeout(350);
                            conn.setRequestMethod("GET");
                            int code = conn.getResponseCode();
                            if (code == 200) {
                                BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8));
                                String line = br.readLine();
                                br.close();
                                if (line != null && line.contains("SOCANLUA_PC")) {
                                    return candidateIp + ":" + targetPort + "|" + line;
                                }
                            }
                        } catch (Exception ignored) {
                        } finally {
                            if (conn != null) conn.disconnect();
                        }
                        return null;
                    }
                }));
            }

            pool.shutdown();
            try {
                pool.awaitTermination(3500, TimeUnit.MILLISECONDS);
            } catch (Exception ignored) {
            }

            for (Future<String> f : futures) {
                try {
                    if (f.isDone()) {
                        String res = f.get();
                        if (res != null && !res.isEmpty()) {
                            return "FOUND:" + res;
                        }
                    }
                } catch (Exception ignored) {
                }
            }
            return "NOT_FOUND";
        }

        @JavascriptInterface
        public String syncWithWindowsServer(String hostPort, String action, String payloadJson) {
            HttpURLConnection conn = null;
            try {
                String cleanHost = (hostPort == null) ? "" : hostPort.trim().replace("http://", "").replace("https://", "");
                if (cleanHost.endsWith("/")) cleanHost = cleanHost.substring(0, cleanHost.length() - 1);
                if (!cleanHost.contains(":")) cleanHost = cleanHost + ":8686";

                String endpoint = "/api/sync";
                if ("ping".equalsIgnoreCase(action)) endpoint = "/api/ping";

                URL url = new URL("http://" + cleanHost + endpoint);
                conn = (HttpURLConnection) url.openConnection();
                conn.setConnectTimeout(3500);
                conn.setReadTimeout(6000);

                if ("push".equalsIgnoreCase(action)) {
                    conn.setRequestMethod("POST");
                    conn.setDoOutput(true);
                    conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
                    byte[] bodyBytes = (payloadJson != null ? payloadJson : "{}").getBytes(StandardCharsets.UTF_8);
                    OutputStream os = conn.getOutputStream();
                    os.write(bodyBytes);
                    os.flush();
                    os.close();
                } else {
                    conn.setRequestMethod("GET");
                }

                int status = conn.getResponseCode();
                if (status >= 200 && status < 300) {
                    BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8));
                    StringBuilder sb = new StringBuilder();
                    String line;
                    while ((line = reader.readLine()) != null) {
                        sb.append(line).append("\n");
                    }
                    reader.close();
                    return "OK:" + sb.toString().trim();
                } else {
                    return "ERR:HTTP_" + status;
                }
            } catch (Exception e) {
                return "ERR:" + e.getMessage();
            } finally {
                if (conn != null) conn.disconnect();
            }
        }

        @JavascriptInterface
        public void saveData(String jsonData) {
            try {
                File file = new File(context.getFilesDir(), DB_FILE_NAME);
                FileOutputStream fos = new FileOutputStream(file);
                fos.write(jsonData.getBytes(StandardCharsets.UTF_8));
                fos.close();
            } catch (Exception e) {
                e.printStackTrace();
            }
        }

        @JavascriptInterface
        public String loadData() {
            try {
                File file = new File(context.getFilesDir(), DB_FILE_NAME);
                if (!file.exists()) {
                    return "";
                }
                FileInputStream fis = new FileInputStream(file);
                BufferedReader reader = new BufferedReader(new InputStreamReader(fis, StandardCharsets.UTF_8));
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = reader.readLine()) != null) {
                    sb.append(line).append("\n");
                }
                reader.close();
                fis.close();
                return sb.toString();
            } catch (Exception e) {
                e.printStackTrace();
                return "";
            }
        }

        @JavascriptInterface
        public void speakVietnamese(String text) {
            speakWithSettings(text, 1.0f, 1.0f);
        }

        @JavascriptInterface
        public void speakWithSettings(String text, float rate, float pitch) {
            if (tts != null && ttsReady) {
                try {
                    tts.setSpeechRate(Math.max(0.4f, Math.min(2.2f, rate)));
                    tts.setPitch(Math.max(0.5f, Math.min(1.6f, pitch)));
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "tts_canlua");
                    } else {
                        tts.speak(text, TextToSpeech.QUEUE_FLUSH, null);
                    }
                } catch (Exception ignored) {
                }
            }
        }

        @JavascriptInterface
        public void playBeep() {
            try {
                ToneGenerator toneGen = new ToneGenerator(AudioManager.STREAM_MUSIC, 90);
                toneGen.startTone(ToneGenerator.TONE_PROP_BEEP, 110);
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void shareText(String title, String content) {
            Intent sendIntent = new Intent();
            sendIntent.setAction(Intent.ACTION_SEND);
            sendIntent.putExtra(Intent.EXTRA_TITLE, title);
            sendIntent.putExtra(Intent.EXTRA_SUBJECT, title);
            sendIntent.putExtra(Intent.EXTRA_TEXT, content);
            sendIntent.setType("text/plain");
            Intent shareIntent = Intent.createChooser(sendIntent, "Chia sẻ phiếu cân lúa");
            shareIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(shareIntent);
        }

        @JavascriptInterface
        public void dialPhone(String phoneNumber) {
            try {
                Intent intent = new Intent(Intent.ACTION_DIAL);
                intent.setData(Uri.parse("tel:" + phoneNumber));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(intent);
            } catch (Exception e) {
                Toast.makeText(context, "Không thể mở trình gọi điện", Toast.LENGTH_SHORT).show();
            }
        }

        @JavascriptInterface
        public void printReceipt(final String jobName, final String htmlContent) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        WebView printWebView = new WebView(MainActivity.this);
                        printWebView.setWebViewClient(new WebViewClient() {
                            @Override
                            public void onPageFinished(WebView view, String url) {
                                PrintManager printManager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                                if (printManager != null) {
                                    PrintDocumentAdapter adapter;
                                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                                        adapter = view.createPrintDocumentAdapter(jobName);
                                    } else {
                                        adapter = view.createPrintDocumentAdapter();
                                    }
                                    printManager.print(jobName, adapter, new PrintAttributes.Builder().build());
                                }
                            }
                        });
                        printWebView.loadDataWithBaseURL(null, htmlContent, "text/HTML", "UTF-8", null);
                    } catch (Exception e) {
                        Toast.makeText(context, "Không thể khởi tạo máy in: " + e.getMessage(), Toast.LENGTH_SHORT).show();
                    }
                }
            });
        }

        @JavascriptInterface
        public void vibrate(int milliseconds) {
            try {
                Vibrator v = (Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);
                if (v != null && v.hasVibrator()) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        v.vibrate(VibrationEffect.createOneShot(milliseconds, VibrationEffect.DEFAULT_AMPLITUDE));
                    } else {
                        v.vibrate(milliseconds);
                    }
                }
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void showToast(final String msg) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Toast.makeText(context, msg, Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public String exportExcelXlsx(final String workbookJsonStr, final String actionMode) {
            try {
                JSONObject wb = new JSONObject(workbookJsonStr);
                String rawName = wb.optString("fileName", "SoCanLua_Export.xlsx");
                if (!rawName.toLowerCase(Locale.ROOT).endsWith(".xlsx")) {
                    rawName = rawName + ".xlsx";
                }
                final String fileName = rawName.replaceAll("[\\\\/:*?\"<>|]", "_");
                final byte[] xlsxBytes = buildXlsxBytes(wb);
                final String mimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

                Uri savedUri = null;
                String displayPath = "Download/SoCanLua/" + fileName;

                // Trên Android 10+ (API 29+, bao gồm Android 14 trên Samsung Galaxy S24 FE):
                // Lưu trực tiếp vào thư mục Download/SoCanLua bằng MediaStore (không cần xin quyền bộ nhớ)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentResolver resolver = context.getContentResolver();
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, fileName);
                    values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
                    values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/SoCanLua");
                    savedUri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (savedUri != null) {
                        OutputStream os = resolver.openOutputStream(savedUri);
                        if (os != null) {
                            os.write(xlsxBytes);
                            os.flush();
                            os.close();
                        }
                    }
                }

                // Fallback nếu thiết bị đời cũ hoặc MediaStore trả về null
                if (savedUri == null) {
                    File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "SoCanLua");
                    if (!dir.exists()) {
                        dir.mkdirs();
                    }
                    File outFile = new File(dir, fileName);
                    try {
                        FileOutputStream fos = new FileOutputStream(outFile);
                        fos.write(xlsxBytes);
                        fos.flush();
                        fos.close();
                        displayPath = outFile.getAbsolutePath();
                    } catch (Exception ex) {
                        File appDir = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                        if (appDir == null) appDir = context.getFilesDir();
                        File fallbackFile = new File(appDir, fileName);
                        FileOutputStream fos2 = new FileOutputStream(fallbackFile);
                        fos2.write(xlsxBytes);
                        fos2.flush();
                        fos2.close();
                        displayPath = fallbackFile.getAbsolutePath();
                    }
                }

                final Uri finalUri = savedUri;
                final String finalPath = displayPath;

                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        Toast.makeText(context, "Đã xuất file Excel: " + finalPath, Toast.LENGTH_LONG).show();
                        if ("share".equalsIgnoreCase(actionMode) && finalUri != null) {
                            try {
                                Intent sendIntent = new Intent(Intent.ACTION_SEND);
                                sendIntent.setType(mimeType);
                                sendIntent.putExtra(Intent.EXTRA_STREAM, finalUri);
                                sendIntent.putExtra(Intent.EXTRA_SUBJECT, fileName);
                                sendIntent.putExtra(Intent.EXTRA_TITLE, fileName);
                                sendIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                                Intent chooser = Intent.createChooser(sendIntent, "Chia sẻ file Excel: " + fileName);
                                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                                context.startActivity(chooser);
                            } catch (Exception e) {
                                Toast.makeText(context, "Không thể chia sẻ file: " + e.getMessage(), Toast.LENGTH_SHORT).show();
                            }
                        } else if ("open".equalsIgnoreCase(actionMode) && finalUri != null) {
                            try {
                                Intent viewIntent = new Intent(Intent.ACTION_VIEW);
                                viewIntent.setDataAndType(finalUri, mimeType);
                                viewIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                                context.startActivity(viewIntent);
                            } catch (Exception e) {
                                // Nếu máy chưa cài app đọc Excel, chuyển sang hộp thoại Chia sẻ file
                                try {
                                    Intent sendIntent = new Intent(Intent.ACTION_SEND);
                                    sendIntent.setType(mimeType);
                                    sendIntent.putExtra(Intent.EXTRA_STREAM, finalUri);
                                    sendIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                                    Intent chooser = Intent.createChooser(sendIntent, "Mở / Chia sẻ file Excel: " + fileName);
                                    chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                                    context.startActivity(chooser);
                                } catch (Exception ignored) {
                                }
                            }
                        }
                    }
                });

                return "OK:" + displayPath;
            } catch (Exception e) {
                e.printStackTrace();
                return "ERR:" + e.getMessage();
            }
        }
    }

    // ==================== BỘ TẠO FILE EXCEL (.XLSX CHUẨN OPENXML) ====================
    private byte[] buildXlsxBytes(JSONObject wb) throws Exception {
        JSONArray sheets = wb.optJSONArray("sheets");
        if (sheets == null || sheets.length() == 0) {
            sheets = new JSONArray();
            JSONObject emptySheet = new JSONObject();
            emptySheet.put("name", "SoCanLua");
            emptySheet.put("rows", new JSONArray());
            sheets.put(emptySheet);
        }

        int sheetCount = sheets.length();
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        ZipOutputStream zos = new ZipOutputStream(baos);

        // 1. [Content_Types].xml
        StringBuilder ct = new StringBuilder();
        ct.append("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n");
        ct.append("<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">");
        ct.append("<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/>");
        ct.append("<Default Extension=\"xml\" ContentType=\"application/xml\"/>");
        ct.append("<Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/>");
        ct.append("<Override PartName=\"/xl/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml\"/>");
        for (int i = 1; i <= sheetCount; i++) {
            ct.append("<Override PartName=\"/xl/worksheets/sheet").append(i).append(".xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>");
        }
        ct.append("</Types>");
        putZipEntry(zos, "[Content_Types].xml", ct.toString());

        // 2. _rels/.rels
        String rootRels = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n"
                + "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">"
                + "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\"/>"
                + "</Relationships>";
        putZipEntry(zos, "_rels/.rels", rootRels);

        // 3. xl/_rels/workbook.xml.rels
        StringBuilder wbRels = new StringBuilder();
        wbRels.append("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n");
        wbRels.append("<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">");
        wbRels.append("<Relationship Id=\"rIdStyles\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/>");
        for (int i = 1; i <= sheetCount; i++) {
            wbRels.append("<Relationship Id=\"rId").append(i).append("\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet").append(i).append(".xml\"/>");
        }
        wbRels.append("</Relationships>");
        putZipEntry(zos, "xl/_rels/workbook.xml.rels", wbRels.toString());

        // 4. xl/workbook.xml
        StringBuilder wbXml = new StringBuilder();
        wbXml.append("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n");
        wbXml.append("<workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\">");
        wbXml.append("<sheets>");
        for (int i = 0; i < sheetCount; i++) {
            JSONObject sh = sheets.getJSONObject(i);
            String rawSheetName = sh.optString("name", "Sheet" + (i + 1));
            String safeSheetName = sanitizeSheetName(rawSheetName, i + 1);
            wbXml.append("<sheet name=\"").append(escapeXml(safeSheetName)).append("\" sheetId=\"").append(i + 1).append("\" r:id=\"rId").append(i + 1).append("\"/>");
        }
        wbXml.append("</sheets></workbook>");
        putZipEntry(zos, "xl/workbook.xml", wbXml.toString());

        // 5. xl/styles.xml
        putZipEntry(zos, "xl/styles.xml", buildStylesXml());

        // 6. xl/worksheets/sheet1..N.xml
        for (int i = 0; i < sheetCount; i++) {
            JSONObject sh = sheets.getJSONObject(i);
            putZipEntry(zos, "xl/worksheets/sheet" + (i + 1) + ".xml", buildWorksheetXml(sh));
        }

        zos.finish();
        zos.close();
        return baos.toByteArray();
    }

    private void putZipEntry(ZipOutputStream zos, String name, String content) throws Exception {
        ZipEntry entry = new ZipEntry(name);
        zos.putNextEntry(entry);
        byte[] data = content.getBytes(StandardCharsets.UTF_8);
        zos.write(data);
        zos.closeEntry();
    }

    private String sanitizeSheetName(String name, int idx) {
        if (name == null || name.trim().isEmpty()) return "Sheet" + idx;
        String cleaned = name.replaceAll("[\\\\/?*\\[\\]:]", "-").trim();
        if (cleaned.length() > 28) {
            cleaned = cleaned.substring(0, 28);
        }
        return cleaned.isEmpty() ? ("Sheet" + idx) : cleaned;
    }

    private String buildStylesXml() {
        // Bảng định dạng màu sắc & font chữ chuẩn theo giao diện Sổ Cân Lúa 2.0:
        // s=0: Mặc định
        // s=1: Tiêu đề lớn (Chữ trắng đậm 13pt, nền xanh đậm #094679, căn giữa, viền mảnh)
        // s=2: Phụ đề / Nhãn nhóm (Chữ xanh đậm #094679 11pt, nền xanh nhạt #E3F2FD, căn giữa, viền mảnh)
        // s=3: Nhãn cột 13 chỉ số (Chữ trắng đậm 11pt, nền xanh đậm #094679, căn trái, viền mảnh)
        // s=4: Giá trị số xanh đậm (Chữ xanh đậm #094679 12pt đậm, căn phải, #,##0.0)
        // s=5: Giá trị số nguyên xanh đậm (Chữ xanh đậm #094679 12pt đậm, căn phải, #,##0)
        // s=6: Giá trị tiền / KL cam đỏ (Chữ cam đỏ #EA431F 12pt đậm, căn phải, #,##0)
        // s=7: Giá trị KL còn lại cam đỏ số lẻ (Chữ cam đỏ #EA431F 12pt đậm, căn phải, #,##0.0)
        // s=8: Giá trị tiền tím (Chữ tím #7B1FA2 12pt đậm, căn phải, #,##0)
        // s=9: Giá trị xanh lá (Chữ xanh lá #2E7D32 11pt đậm, căn phải, #,##0.0)
        // s=10: Ô đơn vị tính (Chữ đen 10pt, nền xám nhạt #F4F7FA, căn giữa, viền mảnh)
        // s=11: Header cột bảng bao (Chữ trắng đậm 11pt, nền xanh dương #1580D8, căn giữa, viền mảnh)
        // s=12: Ô số cân từng bao (Chữ xanh đậm #094679 11pt, căn giữa, viền mảnh, 0.0)
        // s=13: Dòng tổng cột (Chữ xanh đậm #094679 11pt đậm, nền vàng nhạt #FFF8E1, căn giữa, viền mảnh, 0.0)
        // s=14: Dòng tổng bảng (Chữ tím #7B1FA2 11pt đậm, nền tím nhạt #F3E5F5, căn giữa, viền mảnh, 0.0)
        // s=15: Ô văn bản có viền (Chữ đen 11pt, căn trái, viền mảnh)
        // s=16: Ô văn bản căn giữa có viền (Chữ đen 11pt, căn giữa, viền mảnh)
        return "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n"
                + "<styleSheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\">"
                + "<numFmts count=\"2\">"
                + "<numFmt numFmtId=\"164\" formatCode=\"#,##0.0\"/>"
                + "<numFmt numFmtId=\"165\" formatCode=\"#,##0\"/>"
                + "</numFmts>"
                + "<fonts count=\"9\">"
                + "<font><sz val=\"11\"/><color rgb=\"FF263238\"/><name val=\"Arial\"/></font>"
                + "<font><b/><sz val=\"13\"/><color rgb=\"FFFFFFFF\"/><name val=\"Arial\"/></font>"
                + "<font><b/><sz val=\"11\"/><color rgb=\"FF094679\"/><name val=\"Arial\"/></font>"
                + "<font><b/><sz val=\"11\"/><color rgb=\"FFFFFFFF\"/><name val=\"Arial\"/></font>"
                + "<font><b/><sz val=\"12\"/><color rgb=\"FF094679\"/><name val=\"Arial\"/></font>"
                + "<font><b/><sz val=\"12\"/><color rgb=\"FFEA431F\"/><name val=\"Arial\"/></font>"
                + "<font><b/><sz val=\"12\"/><color rgb=\"FF7B1FA2\"/><name val=\"Arial\"/></font>"
                + "<font><b/><sz val=\"11\"/><color rgb=\"FF2E7D32\"/><name val=\"Arial\"/></font>"
                + "<font><sz val=\"11\"/><color rgb=\"FF094679\"/><name val=\"Arial\"/></font>"
                + "</fonts>"
                + "<fills count=\"8\">"
                + "<fill><patternFill patternType=\"none\"/></fill>"
                + "<fill><patternFill patternType=\"gray125\"/></fill>"
                + "<fill><patternFill patternType=\"solid\"><fgColor rgb=\"FF094679\"/></patternFill></fill>"
                + "<fill><patternFill patternType=\"solid\"><fgColor rgb=\"FFE3F2FD\"/></patternFill></fill>"
                + "<fill><patternFill patternType=\"solid\"><fgColor rgb=\"FFF4F7FA\"/></patternFill></fill>"
                + "<fill><patternFill patternType=\"solid\"><fgColor rgb=\"FF1580D8\"/></patternFill></fill>"
                + "<fill><patternFill patternType=\"solid\"><fgColor rgb=\"FFFFF8E1\"/></patternFill></fill>"
                + "<fill><patternFill patternType=\"solid\"><fgColor rgb=\"FFF3E5F5\"/></patternFill></fill>"
                + "</fills>"
                + "<borders count=\"2\">"
                + "<border><left/><right/><top/><bottom/><diagonal/></border>"
                + "<border>"
                + "<left style=\"thin\"><color rgb=\"FFB0BEC5\"/></left>"
                + "<right style=\"thin\"><color rgb=\"FFB0BEC5\"/></right>"
                + "<top style=\"thin\"><color rgb=\"FFB0BEC5\"/></top>"
                + "<bottom style=\"thin\"><color rgb=\"FFB0BEC5\"/></bottom>"
                + "<diagonal/>"
                + "</border>"
                + "</borders>"
                + "<cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs>"
                + "<cellXfs count=\"17\">"
                + "<xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\"/>"
                + "<xf numFmtId=\"0\" fontId=\"1\" fillId=\"2\" borderId=\"1\" xfId=\"0\" applyFont=\"1\" applyFill=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment horizontal=\"center\" vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"0\" fontId=\"2\" fillId=\"3\" borderId=\"1\" xfId=\"0\" applyFont=\"1\" applyFill=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment horizontal=\"center\" vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"0\" fontId=\"3\" fillId=\"2\" borderId=\"1\" xfId=\"0\" applyFont=\"1\" applyFill=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment horizontal=\"left\" vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"164\" fontId=\"4\" fillId=\"0\" borderId=\"1\" xfId=\"0\" applyNumberFormat=\"1\" applyFont=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment horizontal=\"right\" vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"165\" fontId=\"4\" fillId=\"0\" borderId=\"1\" xfId=\"0\" applyNumberFormat=\"1\" applyFont=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment horizontal=\"right\" vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"165\" fontId=\"5\" fillId=\"0\" borderId=\"1\" xfId=\"0\" applyNumberFormat=\"1\" applyFont=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment horizontal=\"right\" vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"164\" fontId=\"5\" fillId=\"0\" borderId=\"1\" xfId=\"0\" applyNumberFormat=\"1\" applyFont=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment horizontal=\"right\" vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"165\" fontId=\"6\" fillId=\"0\" borderId=\"1\" xfId=\"0\" applyNumberFormat=\"1\" applyFont=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment horizontal=\"right\" vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"164\" fontId=\"7\" fillId=\"0\" borderId=\"1\" xfId=\"0\" applyNumberFormat=\"1\" applyFont=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment horizontal=\"right\" vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"0\" fontId=\"0\" fillId=\"4\" borderId=\"1\" xfId=\"0\" applyFont=\"1\" applyFill=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment horizontal=\"center\" vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"0\" fontId=\"3\" fillId=\"5\" borderId=\"1\" xfId=\"0\" applyFont=\"1\" applyFill=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment horizontal=\"center\" vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"164\" fontId=\"8\" fillId=\"0\" borderId=\"1\" xfId=\"0\" applyNumberFormat=\"1\" applyFont=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment horizontal=\"center\" vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"164\" fontId=\"2\" fillId=\"6\" borderId=\"1\" xfId=\"0\" applyNumberFormat=\"1\" applyFont=\"1\" applyFill=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment horizontal=\"center\" vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"164\" fontId=\"6\" fillId=\"7\" borderId=\"1\" xfId=\"0\" applyNumberFormat=\"1\" applyFont=\"1\" applyFill=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment horizontal=\"center\" vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"1\" xfId=\"0\" applyFont=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment horizontal=\"left\" vertical=\"center\"/></xf>"
                + "<xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"1\" xfId=\"0\" applyFont=\"1\" applyBorder=\"1\" applyAlignment=\"1\"><alignment horizontal=\"center\" vertical=\"center\"/></xf>"
                + "</cellXfs>"
                + "</styleSheet>";
    }

    private String buildWorksheetXml(JSONObject sheet) throws Exception {
        StringBuilder sb = new StringBuilder();
        sb.append("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n");
        sb.append("<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\">");

        JSONArray colWidths = sheet.optJSONArray("colWidths");
        if (colWidths != null && colWidths.length() > 0) {
            sb.append("<cols>");
            for (int c = 0; c < colWidths.length(); c++) {
                double w = colWidths.optDouble(c, 14.0);
                sb.append("<col min=\"").append(c + 1).append("\" max=\"").append(c + 1).append("\" width=\"").append(w).append("\" customWidth=\"1\"/>");
            }
            sb.append("</cols>");
        }

        sb.append("<sheetData>");
        JSONArray rows = sheet.optJSONArray("rows");
        if (rows != null) {
            for (int r = 0; r < rows.length(); r++) {
                JSONArray rowCells = rows.optJSONArray(r);
                int rowNum = r + 1;
                if (rowCells == null || rowCells.length() == 0) {
                    sb.append("<row r=\"").append(rowNum).append("\"/>");
                    continue;
                }
                sb.append("<row r=\"").append(rowNum).append("\" ht=\"21\" customHeight=\"1\">");
                for (int c = 0; c < rowCells.length(); c++) {
                    Object cellObj = rowCells.opt(c);
                    if (cellObj == null || cellObj == JSONObject.NULL) continue;

                    String cellRef = colName(c) + rowNum;
                    int styleIdx = 0;
                    String type = "s";
                    Object val = "";

                    if (cellObj instanceof JSONObject) {
                        JSONObject cj = (JSONObject) cellObj;
                        styleIdx = cj.optInt("s", 0);
                        type = cj.optString("t", "s");
                        val = cj.opt("v");
                    } else if (cellObj instanceof Number) {
                        type = "n";
                        val = cellObj;
                    } else {
                        val = String.valueOf(cellObj);
                    }

                    if (val == null || val == JSONObject.NULL) val = "";

                    if ("n".equals(type) && !String.valueOf(val).trim().isEmpty()) {
                        sb.append("<c r=\"").append(cellRef).append("\" s=\"").append(styleIdx).append("\"><v>")
                          .append(escapeXml(String.valueOf(val))).append("</v></c>");
                    } else {
                        sb.append("<c r=\"").append(cellRef).append("\" s=\"").append(styleIdx).append("\" t=\"inlineStr\"><is><t>")
                          .append(escapeXml(String.valueOf(val))).append("</t></is></c>");
                    }
                }
                sb.append("</row>");
            }
        }
        sb.append("</sheetData>");

        JSONArray merges = sheet.optJSONArray("merges");
        if (merges != null && merges.length() > 0) {
            sb.append("<mergeCells count=\"").append(merges.length()).append("\">");
            for (int m = 0; m < merges.length(); m++) {
                String ref = merges.optString(m, "");
                if (!ref.isEmpty()) {
                    sb.append("<mergeCell ref=\"").append(escapeXml(ref)).append("\"/>");
                }
            }
            sb.append("</mergeCells>");
        }

        sb.append("</worksheet>");
        return sb.toString();
    }

    private String colName(int colIdx) {
        StringBuilder sb = new StringBuilder();
        int n = colIdx;
        while (n >= 0) {
            sb.insert(0, (char) ('A' + (n % 26)));
            n = (n / 26) - 1;
        }
        return sb.toString();
    }

    private String escapeXml(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&apos;");
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK && webView != null) {
            webView.evaluateJavascript("if(window.handleAndroidBack) { window.handleAndroidBack(); } else { 'EXIT'; }", new android.webkit.ValueCallback<String>() {
                @Override
                public void onReceiveValue(String value) {
                    if (value != null && value.contains("EXIT")) {
                        finish();
                    }
                }
            });
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    @Override
    protected void onDestroy() {
        if (tts != null) {
            tts.stop();
            tts.shutdown();
        }
        super.onDestroy();
    }
}
