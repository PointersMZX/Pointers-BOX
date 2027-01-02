package cc.pointers.box;

import android.content.Context;
import android.webkit.CookieManager;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * 自定义下载目录（SAF tree）时的下载（v2.8.2）：
 * DownloadManager 不能写用户自选的文件夹，这里用 HttpURLConnection 下载到应用缓存临时文件
 * → 拷进 tree，进度/完成/失败事件走与 blob 桥下载同一条通道（负数 id，经 DownloadTracker）。
 * 取消：DownloadTracker.cancel 触发这里的取消回调（中断线程 + 标记 cancelled）。
 */
public final class TreeDownload {

    private static final int CONNECT_TIMEOUT_MS = 15_000;
    private static final int READ_TIMEOUT_MS = 30_000;
    private static final int MAX_REDIRECTS = 5;

    private TreeDownload() {
    }

    public static void start(final Context ctx, final String url, final String name,
                             final String userAgent, final String mime, final String referer,
                             final long contentLength) {
        final DownloadTracker tracker = DownloadTracker.get(ctx);
        final long id = tracker.allocCustomId();
        DownloadEventBus.postStarted(id, name, contentLength > 0 ? contentLength : -1, "");
        final AtomicBoolean cancelled = new AtomicBoolean(false);
        final Thread[] holder = new Thread[1];
        tracker.registerCustom(id, () -> {
            cancelled.set(true);
            final Thread t = holder[0];
            if (t != null) t.interrupt();
        });
        final Thread thread = new Thread(() -> {
            File tmp = null;
            HttpURLConnection conn = null;
            try {
                conn = openWithRedirects(url, userAgent, referer);
                // minSdk 22：getContentLengthLong 是 API 24+，这里用 int 版（下载体积不会超 2GB）
                final int len = conn.getContentLength();
                final long total = len > 0 ? (long) len : contentLength;
                tmp = File.createTempFile("pbox-dl-", ".tmp", ctx.getCacheDir());
                long received = 0;
                long lastPost = 0;
                try (InputStream in = conn.getInputStream(); FileOutputStream out = new FileOutputStream(tmp)) {
                    final byte[] buf = new byte[64 * 1024];
                    int n;
                    while ((n = in.read(buf)) != -1) {
                        if (cancelled.get()) throw new InterruptedException("cancelled");
                        out.write(buf, 0, n);
                        received += n;
                        final long now = System.currentTimeMillis();
                        if (now - lastPost >= 600) {
                            lastPost = now;
                            DownloadEventBus.postProgress(id, name, received, total > 0 ? total : -1, "");
                        }
                    }
                }
                if (cancelled.get()) throw new InterruptedException("cancelled");
                final String saved = DownloadDirStore.copyFile(ctx, tmp, name);
                tracker.customDone(id);
                if (saved == null) {
                    tracker.blobFailed(id, name);
                    return;
                }
                tracker.blobSaved(id, name, saved, received);
            } catch (Exception e) {
                tracker.customDone(id);
                if (cancelled.get()) {
                    DownloadEventBus.postDone(id, name, "cancelled", "");
                } else {
                    tracker.blobFailed(id, name);
                }
            } finally {
                if (conn != null) {
                    try {
                        conn.disconnect();
                    } catch (Exception ignored) {
                    }
                }
                if (tmp != null && tmp.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    tmp.delete();
                }
            }
        }, "pbox-tree-download");
        holder[0] = thread;
        thread.start();
    }

    /** 带 Cookie/UA/Referer 与跨域重定向的 GET；非 2xx 抛异常 */
    private static HttpURLConnection openWithRedirects(String url, String ua, String referer) throws Exception {
        String current = url;
        for (int i = 0; i <= MAX_REDIRECTS; i++) {
            final HttpURLConnection conn = (HttpURLConnection) new URL(current).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(CONNECT_TIMEOUT_MS);
            conn.setReadTimeout(READ_TIMEOUT_MS);
            if (ua != null && !ua.isEmpty()) conn.setRequestProperty("User-Agent", ua);
            if (referer != null && !referer.isEmpty()) conn.setRequestProperty("Referer", referer);
            final String cookie = CookieManager.getInstance().getCookie(current);
            if (cookie != null) conn.setRequestProperty("Cookie", cookie);
            final int code = conn.getResponseCode();
            if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                final String loc = conn.getHeaderField("Location");
                conn.disconnect();
                if (loc == null) throw new Exception("redirect without location");
                current = new URL(new URL(current), loc).toString();
                continue;
            }
            if (code < 200 || code >= 300) {
                conn.disconnect();
                throw new Exception("HTTP " + code);
            }
            return conn;
        }
        throw new Exception("too many redirects");
    }
}
