package ir.mjb4khshi.mehestan;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.pdf.PdfRenderer;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.provider.MediaStore;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Toast;

import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.BridgeActivity;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;

public class MainActivity extends BridgeActivity {
    private static final String CHANNEL_ID = "mehestan_moodle_channel";
    private static final int NOTIF_REQ_CODE = 4051;

    private static class PdfSession {
        PdfRenderer renderer;
        ParcelFileDescriptor pfd;
        File tempFile;
    }

    private final Map<String, PdfSession> pdfSessions = new ConcurrentHashMap<>();

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(MehestanIconPlugin.class);
        super.onCreate(savedInstanceState);

        createNotificationChannel();
        requestNotificationPermissionIfNeeded();

        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            WebSettings settings = webView.getSettings();
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);

            // رابط نیتیو امن برای انتقال مستقیم دیتا و باز کردن اپلیکیشن سروستان
            webView.addJavascriptInterface(new Object() {
                @JavascriptInterface
                public boolean openSarvestan(String deepLinkUrl) {
                    try {
                        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(deepLinkUrl));
                        intent.setPackage("ir.mjb4khshi.sarvestan.kntu");
                        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(intent);
                        return true;
                    } catch (Exception e) {
                        try {
                            Intent genericIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(deepLinkUrl));
                            genericIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            startActivity(genericIntent);
                            return true;
                        } catch (Exception e2) {
                            try {
                                Intent webIntent = new Intent(Intent.ACTION_VIEW, Uri.parse("https://mjb4khshi.github.io/sarvestan"));
                                webIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                                startActivity(webIntent);
                            } catch (Exception ignored) {}
                            return false;
                        }
                    }
                }
            }, "SarvestanLauncher");

            // رابط نیتیو رسمی اعلان‌های سیستمی و مدیریت فایل‌های اندروید
            webView.addJavascriptInterface(new Object() {
                @JavascriptInterface
                public boolean showNotification(String title, String body, int notifId) {
                    return sendSystemNotification(title, body, notifId);
                }

                @JavascriptInterface
                public boolean requestPermission() {
                    requestNotificationPermissionIfNeeded();
                    return true;
                }

                @JavascriptInterface
                public boolean isSupported() {
                    return true;
                }

                @JavascriptInterface
                public boolean exportCalendar(String icsContent, String filename) {
                    try {
                        Context ctx = MainActivity.this;
                        File cacheDir = new File(ctx.getCacheDir(), "exported_calendars");
                        if (!cacheDir.exists()) cacheDir.mkdirs();
                        File icsFile = new File(cacheDir, filename != null && !filename.isEmpty() ? filename : "mehestan_deadlines.ics");
                        try (FileOutputStream fos = new FileOutputStream(icsFile)) {
                            fos.write(icsContent.getBytes(java.nio.charset.StandardCharsets.UTF_8));
                            fos.flush();
                        }
                        Uri contentUri = androidx.core.content.FileProvider.getUriForFile(
                            ctx,
                            ctx.getPackageName() + ".fileprovider",
                            icsFile
                        );

                        try {
                            Intent viewIntent = new Intent(Intent.ACTION_VIEW);
                            viewIntent.setDataAndType(contentUri, "text/calendar");
                            viewIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                            Intent chooser = Intent.createChooser(viewIntent, "افزودن به تقویم گوشی");
                            chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                            startActivity(chooser);
                            return true;
                        } catch (android.content.ActivityNotFoundException anf) {
                            Intent shareIntent = new Intent(Intent.ACTION_SEND);
                            shareIntent.setType("text/calendar");
                            shareIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
                            shareIntent.putExtra(Intent.EXTRA_SUBJECT, "تقویم موعد تکالیف مهستان");
                            shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

                            Intent chooser = Intent.createChooser(shareIntent, "خروجی تقویم و ددلاین‌ها");
                            chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                            startActivity(chooser);
                            return true;
                        }
                    } catch (Exception e) {
                        e.printStackTrace();
                        return false;
                    }
                }

                @JavascriptInterface
                public boolean openFileWithApp(String base64Content, String filename, String mimeType) {
                    try {
                        Context ctx = MainActivity.this;
                        File cacheDir = new File(ctx.getCacheDir(), "shared_docs");
                        if (!cacheDir.exists()) cacheDir.mkdirs();
                        File docFile = new File(cacheDir, filename != null && !filename.isEmpty() ? filename : "document.pdf");
                        byte[] bytes = android.util.Base64.decode(base64Content, android.util.Base64.DEFAULT);
                        try (FileOutputStream fos = new FileOutputStream(docFile)) {
                            fos.write(bytes);
                            fos.flush();
                        }
                        Uri contentUri = androidx.core.content.FileProvider.getUriForFile(
                            ctx,
                            ctx.getPackageName() + ".fileprovider",
                            docFile
                        );

                        Intent viewIntent = new Intent(Intent.ACTION_VIEW);
                        viewIntent.setDataAndType(contentUri, mimeType != null && !mimeType.isEmpty() ? mimeType : "application/pdf");
                        viewIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);

                        Intent chooser = Intent.createChooser(viewIntent, "باز کردن با برنامه");
                        chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(chooser);
                        return true;
                    } catch (Exception e) {
                        e.printStackTrace();
                        return false;
                    }
                }

                @JavascriptInterface
                public String openPdfSession(String base64Content) {
                    JSONObject res = new JSONObject();
                    try {
                        byte[] bytes = android.util.Base64.decode(base64Content, android.util.Base64.DEFAULT);
                        File dir = new File(getCacheDir(), "pdf_sessions");
                        if (!dir.exists()) dir.mkdirs();
                        String sessionId = UUID.randomUUID().toString();
                        File tempFile = new File(dir, sessionId + ".pdf");
                        try (FileOutputStream fos = new FileOutputStream(tempFile)) {
                            fos.write(bytes);
                            fos.flush();
                        }
                        ParcelFileDescriptor pfd = ParcelFileDescriptor.open(tempFile, ParcelFileDescriptor.MODE_READ_ONLY);
                        PdfRenderer renderer = new PdfRenderer(pfd);
                        PdfSession session = new PdfSession();
                        session.renderer = renderer;
                        session.pfd = pfd;
                        session.tempFile = tempFile;
                        pdfSessions.put(sessionId, session);

                        res.put("ok", true);
                        res.put("sessionId", sessionId);
                        res.put("pageCount", renderer.getPageCount());
                        return res.toString();
                    } catch (Exception e) {
                        try {
                            res.put("ok", false);
                            res.put("error", e.getMessage() != null ? e.getMessage() : "PDF open failed");
                        } catch (Exception ignored) {}
                        return res.toString();
                    }
                }

                @JavascriptInterface
                public String renderPdfPage(String sessionId, int pageIndex, int targetWidthPx) {
                    PdfSession session = pdfSessions.get(sessionId);
                    if (session == null || session.renderer == null) return "";
                    synchronized (session) {
                        PdfRenderer.Page page = null;
                        try {
                            if (pageIndex < 0 || pageIndex >= session.renderer.getPageCount()) return "";
                            page = session.renderer.openPage(pageIndex);
                            int width = Math.max(200, Math.min(targetWidthPx, 2400));
                            int height = Math.max(1, (int) Math.round(width * ((double) page.getHeight() / Math.max(1, page.getWidth()))));
                            Bitmap bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
                            Canvas canvas = new Canvas(bitmap);
                            canvas.drawColor(Color.WHITE);
                            page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
                            ByteArrayOutputStream baos = new ByteArrayOutputStream();
                            bitmap.compress(Bitmap.CompressFormat.PNG, 100, baos);
                            bitmap.recycle();
                            String b64 = android.util.Base64.encodeToString(baos.toByteArray(), android.util.Base64.NO_WRAP);
                            return "data:image/png;base64," + b64;
                        } catch (Exception e) {
                            e.printStackTrace();
                            return "";
                        } finally {
                            if (page != null) {
                                try {
                                    page.close();
                                } catch (Exception ignored) {}
                            }
                        }
                    }
                }

                @JavascriptInterface
                public void closePdfSession(String sessionId) {
                    closePdfSessionInternal(sessionId);
                }

                @JavascriptInterface
                public String saveFileToDownloads(String base64Content, String filename, String mimeType) {
                    try {
                        byte[] bytes = android.util.Base64.decode(base64Content, android.util.Base64.DEFAULT);
                        return saveBytesToDownloads(bytes, filename, mimeType);
                    } catch (Exception e) {
                        JSONObject err = new JSONObject();
                        try {
                            err.put("ok", false);
                            err.put("error", e.getMessage() != null ? e.getMessage() : "Save failed");
                        } catch (Exception ignored) {}
                        return err.toString();
                    }
                }

                @JavascriptInterface
                public String downloadUrlToDownloads(String urlStr, String filename, String mimeType) {
                    try {
                        byte[] bytes = fetchUrlBytes(urlStr);
                        return saveBytesToDownloads(bytes, filename, mimeType);
                    } catch (Exception e) {
                        JSONObject err = new JSONObject();
                        try {
                            err.put("ok", false);
                            err.put("error", e.getMessage() != null ? e.getMessage() : "Download failed");
                        } catch (Exception ignored) {}
                        return err.toString();
                    }
                }

                @JavascriptInterface
                public boolean openSavedUri(String uriStr, String mimeType) {
                    try {
                        if (uriStr == null || uriStr.isEmpty()) return false;
                        Uri targetUri = Uri.parse(uriStr);
                        if ("file".equalsIgnoreCase(targetUri.getScheme()) && targetUri.getPath() != null) {
                            targetUri = androidx.core.content.FileProvider.getUriForFile(
                                MainActivity.this,
                                getPackageName() + ".fileprovider",
                                new File(targetUri.getPath())
                            );
                        }
                        Intent viewIntent = new Intent(Intent.ACTION_VIEW);
                        viewIntent.setDataAndType(targetUri, (mimeType != null && !mimeType.isEmpty()) ? mimeType : "*/*");
                        viewIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                        Intent chooser = Intent.createChooser(viewIntent, "باز کردن با برنامه");
                        chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(chooser);
                        return true;
                    } catch (Exception e) {
                        e.printStackTrace();
                        return false;
                    }
                }

                @JavascriptInterface
                public boolean shareFile(String base64Content, String filename, String mimeType) {
                    try {
                        Context ctx = MainActivity.this;
                        File cacheDir = new File(ctx.getCacheDir(), "shared_docs");
                        if (!cacheDir.exists()) cacheDir.mkdirs();
                        String safeName = sanitizeFilename(filename, "document.pdf");
                        File docFile = new File(cacheDir, safeName);
                        byte[] bytes = android.util.Base64.decode(base64Content, android.util.Base64.DEFAULT);
                        try (FileOutputStream fos = new FileOutputStream(docFile)) {
                            fos.write(bytes);
                            fos.flush();
                        }
                        Uri contentUri = androidx.core.content.FileProvider.getUriForFile(
                            ctx,
                            ctx.getPackageName() + ".fileprovider",
                            docFile
                        );
                        Intent shareIntent = new Intent(Intent.ACTION_SEND);
                        shareIntent.setType((mimeType != null && !mimeType.isEmpty()) ? mimeType : "*/*");
                        shareIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
                        shareIntent.putExtra(Intent.EXTRA_SUBJECT, safeName);
                        shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        Intent chooser = Intent.createChooser(shareIntent, "اشتراک‌گذاری فایل");
                        chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(chooser);
                        return true;
                    } catch (Exception e) {
                        e.printStackTrace();
                        return false;
                    }
                }
            }, "NativeNotifier");

            webView.setDownloadListener(new DownloadListener() {
                @Override
                public void onDownloadStart(String url, String userAgent, String contentDisposition, String mimetype, long contentLength) {
                    if (url == null || url.isEmpty() || url.startsWith("blob:") || url.startsWith("data:")) {
                        return;
                    }
                    final String guessedName = URLUtil.guessFileName(url, contentDisposition, mimetype);
                    final String finalMime = (mimetype != null && !mimetype.isEmpty()) ? mimetype : "application/octet-stream";
                    Executors.newSingleThreadExecutor().execute(() -> {
                        try {
                            byte[] bytes = fetchUrlBytes(url);
                            String jsonStr = saveBytesToDownloads(bytes, guessedName, finalMime);
                            JSONObject obj = new JSONObject(jsonStr);
                            boolean ok = obj.optBoolean("ok", false);
                            String savedName = obj.optString("savedName", guessedName);
                            runOnUiThread(() -> Toast.makeText(
                                MainActivity.this,
                                ok ? ("فایل در Download/Mehestan ذخیره شد: " + savedName) : "خطا در دانلود فایل",
                                Toast.LENGTH_LONG
                            ).show());
                        } catch (Exception e) {
                            runOnUiThread(() -> Toast.makeText(
                                MainActivity.this,
                                "خطا در دانلود فایل",
                                Toast.LENGTH_SHORT
                            ).show());
                        }
                    });
                }
            });
        }
    }

    private String sanitizeFilename(String filename, String fallback) {
        String raw = (filename != null && !filename.trim().isEmpty()) ? filename.trim() : fallback;
        return raw.replaceAll("[/\\\\?%*:|\"<>]", "_");
    }

    private byte[] fetchUrlBytes(String urlStr) throws Exception {
        URL url = new URL(urlStr);
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setInstanceFollowRedirects(true);
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(30000);
        String cookies = CookieManager.getInstance().getCookie(urlStr);
        if (cookies != null && !cookies.isEmpty()) {
            conn.setRequestProperty("Cookie", cookies);
        }
        conn.connect();
        try (InputStream is = conn.getInputStream(); ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int len;
            while ((len = is.read(buf)) != -1) {
                baos.write(buf, 0, len);
            }
            return baos.toByteArray();
        } finally {
            conn.disconnect();
        }
    }

    private String saveBytesToDownloads(byte[] bytes, String filename, String mimeType) throws Exception {
        String safeName = sanitizeFilename(filename, "mehestan_file");
        String safeMime = (mimeType != null && !mimeType.trim().isEmpty()) ? mimeType.trim() : "application/octet-stream";
        JSONObject res = new JSONObject();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContentResolver resolver = getContentResolver();
            ContentValues values = new ContentValues();
            values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
            values.put(MediaStore.Downloads.MIME_TYPE, safeMime);
            values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Mehestan");
            values.put(MediaStore.Downloads.IS_PENDING, 1);

            Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) {
                throw new IllegalStateException("MediaStore insert returned null");
            }
            try (OutputStream os = resolver.openOutputStream(uri)) {
                if (os == null) throw new IllegalStateException("Failed to open output stream");
                os.write(bytes);
                os.flush();
            }
            ContentValues doneValues = new ContentValues();
            doneValues.put(MediaStore.Downloads.IS_PENDING, 0);
            resolver.update(uri, doneValues, null, null);

            res.put("ok", true);
            res.put("displayPath", "Download/Mehestan/" + safeName);
            res.put("savedName", safeName);
            res.put("size", bytes.length);
            res.put("uri", uri.toString());
            return res.toString();
        } else {
            File downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
            File mehestanDir = new File(downloadsDir, "Mehestan");
            if (!mehestanDir.exists()) mehestanDir.mkdirs();
            File targetFile = new File(mehestanDir, safeName);
            try (FileOutputStream fos = new FileOutputStream(targetFile)) {
                fos.write(bytes);
                fos.flush();
            }
            MediaScannerConnection.scanFile(this, new String[]{targetFile.getAbsolutePath()}, new String[]{safeMime}, null);

            res.put("ok", true);
            res.put("displayPath", "Download/Mehestan/" + safeName);
            res.put("savedName", safeName);
            res.put("size", bytes.length);
            res.put("uri", Uri.fromFile(targetFile).toString());
            return res.toString();
        }
    }

    private void closePdfSessionInternal(String sessionId) {
        if (sessionId == null) return;
        PdfSession session = pdfSessions.remove(sessionId);
        if (session != null) {
            synchronized (session) {
                try { if (session.renderer != null) session.renderer.close(); } catch (Exception ignored) {}
                try { if (session.pfd != null) session.pfd.close(); } catch (Exception ignored) {}
                try { if (session.tempFile != null && session.tempFile.exists()) session.tempFile.delete(); } catch (Exception ignored) {}
            }
        }
    }

    @Override
    public void onDestroy() {
        for (String id : pdfSessions.keySet().toArray(new String[0])) {
            closePdfSessionInternal(id);
        }
        super.onDestroy();
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "اعلان‌های مودل مهستان",
                NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("اطلاعیه‌ها، پیام‌ها و نمرات سامانه مودل");
            channel.enableVibration(true);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) {
                nm.createNotificationChannel(channel);
            }
        }
    }

    private void requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= 33) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIF_REQ_CODE);
            }
        }
    }

    private boolean sendSystemNotification(String title, String body, int notifId) {
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return false;

            Intent intent = new Intent(this, MainActivity.class);
            intent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                flags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent pi = PendingIntent.getActivity(this, 0, intent, flags);

            NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(pi);

            nm.notify(notifId > 0 ? notifId : (int) System.currentTimeMillis(), builder.build());
            return true;
        } catch (Exception e) {
            e.printStackTrace();
            return false;
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        forceWebViewLayout();
    }

    @Override
    public void onStart() {
        super.onStart();
        forceWebViewLayout();
    }

    @Override
    public void onResume() {
        super.onResume();
        forceWebViewLayout();
    }

    private void forceWebViewLayout() {
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView wv = getBridge().getWebView();
            wv.post(() -> {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    WebView webView = getBridge().getWebView();
                    webView.onResume();
                    webView.resumeTimers();
                    webView.requestLayout();
                    webView.invalidate();
                }
            });
            wv.postDelayed(() -> {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    WebView webView = getBridge().getWebView();
                    webView.requestLayout();
                    webView.invalidate();
                }
            }, 150);
        }
    }
}
