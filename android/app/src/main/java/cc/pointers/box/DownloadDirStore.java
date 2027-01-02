package cc.pointers.box;

import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.UriPermission;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;

import java.io.File;
import java.io.FileInputStream;
import java.io.OutputStream;
import java.util.HashSet;
import java.util.Set;

/**
 * 下载目录存储（v2.8.2）：
 * 默认 = 系统公共「下载」目录（DownloadManager / MediaStore 写入，行为同旧版）；
 * 用户可用系统文件夹选择器（ACTION_OPEN_DOCUMENT_TREE，SAF tree）改到任意文件夹
 * （参考 LGAnalysisPro 的 Storage.kt）。选中的 tree URI 带持久化读写授权存 SharedPreferences，
 * 重启后仍有效；授权失效（文件夹被删等）自动回落默认目录。
 */
public final class DownloadDirStore {

    /** 与渲染层 DEFAULT_ANDROID_DOWNLOAD_DIR 保持一致 */
    public static final String DEFAULT_LABEL = "/storage/emulated/0/Download";

    private static final String PREFS = "pbox_download_dir";
    private static final String KEY_TREE = "tree_uri";
    private static final int TAKE_FLAGS =
            Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;

    private DownloadDirStore() {
    }

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** 当前自定义目录的 tree URI；没选过或授权已失效返回 null */
    public static Uri tree(Context ctx) {
        final String s = prefs(ctx).getString(KEY_TREE, "");
        if (s == null || s.isEmpty()) return null;
        final Uri u = Uri.parse(s);
        try {
            for (UriPermission p : ctx.getContentResolver().getPersistedUriPermissions()) {
                if (p.getUri().equals(u) && p.isWritePermission()) return u;
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    /** 记住用户选中的文件夹（持久授权；放掉旧目录的授权） */
    public static void setTree(Context ctx, Uri uri) {
        final Context app = ctx.getApplicationContext();
        try {
            app.getContentResolver().takePersistableUriPermission(uri, TAKE_FLAGS);
        } catch (Exception ignored) {
        }
        final String old = prefs(app).getString(KEY_TREE, "");
        if (old != null && !old.isEmpty() && !old.equals(uri.toString())) {
            try {
                app.getContentResolver().releasePersistableUriPermission(Uri.parse(old), TAKE_FLAGS);
            } catch (Exception ignored) {
            }
        }
        prefs(app).edit().putString(KEY_TREE, uri.toString()).apply();
    }

    /** 恢复默认下载目录 */
    public static void clear(Context ctx) {
        final Context app = ctx.getApplicationContext();
        final String old = prefs(app).getString(KEY_TREE, "");
        if (old != null && !old.isEmpty()) {
            try {
                app.getContentResolver().releasePersistableUriPermission(Uri.parse(old), TAKE_FLAGS);
            } catch (Exception ignored) {
            }
        }
        prefs(app).edit().remove(KEY_TREE).apply();
    }

    /** 给人看的目录名：「内部存储/Download/点星盒子」「SD 卡/…」；没选过返回 null */
    public static String label(Context ctx) {
        final Uri t = tree(ctx);
        if (t == null) return null;
        String id;
        try {
            id = DocumentsContract.getTreeDocumentId(t);
        } catch (Exception e) {
            return "自选文件夹";
        }
        final int sep = id.indexOf(':');
        final String vol = sep >= 0 ? id.substring(0, sep) : "";
        final String path = sep >= 0 ? id.substring(sep + 1) : id;
        String root = "";
        if ("primary".equals(vol)) root = "内部存储";
        else if (!vol.isEmpty() && "com.android.externalstorage.documents".equals(t.getAuthority())) root = "SD 卡";
        final StringBuilder sb = new StringBuilder();
        if (!root.isEmpty()) sb.append(root);
        if (!path.isEmpty()) {
            if (sb.length() > 0) sb.append('/');
            sb.append(path);
        }
        return sb.length() > 0 ? sb.toString() : "自选文件夹";
    }

    /** 当前生效的下载目录名（默认或自选） */
    public static String currentLabel(Context ctx) {
        final String l = label(ctx);
        return l != null ? l : DEFAULT_LABEL;
    }

    /** 在自选目录里新建文件并写入字节；重名自动加「 (n)」。成功返回「目录名/文件名」，失败 null */
    public static String writeBytes(Context ctx, String name, byte[] bytes) {
        final Uri tree = tree(ctx);
        if (tree == null) return null;
        OutputStream out = null;
        Uri fileUri = null;
        try {
            final ContentResolver r = ctx.getContentResolver();
            final String rootId = DocumentsContract.getTreeDocumentId(tree);
            final Uri parent = DocumentsContract.buildDocumentUriUsingTree(tree, rootId);
            final String unique = uniqueName(r, tree, rootId, name);
            fileUri = DocumentsContract.createDocument(r, parent, mimeOf(unique), unique);
            if (fileUri == null) return null;
            out = r.openOutputStream(fileUri, "w");
            if (out == null) {
                deleteQuietly(r, fileUri);
                return null;
            }
            out.write(bytes);
            out.flush();
            out.close();
            out = null;
            return currentLabel(ctx) + "/" + unique;
        } catch (Exception e) {
            try {
                if (out != null) out.close();
            } catch (Exception ignored) {
            }
            if (fileUri != null) deleteQuietly(ctx.getContentResolver(), fileUri);
            return null;
        }
    }

    /** 把临时文件拷进自选目录；成功返回「目录名/文件名」，失败 null */
    public static String copyFile(Context ctx, File src, String name) {
        final Uri tree = tree(ctx);
        if (tree == null) return null;
        OutputStream out = null;
        Uri fileUri = null;
        try {
            final ContentResolver r = ctx.getContentResolver();
            final String rootId = DocumentsContract.getTreeDocumentId(tree);
            final Uri parent = DocumentsContract.buildDocumentUriUsingTree(tree, rootId);
            final String unique = uniqueName(r, tree, rootId, name);
            fileUri = DocumentsContract.createDocument(r, parent, mimeOf(unique), unique);
            if (fileUri == null) return null;
            out = r.openOutputStream(fileUri, "w");
            if (out == null) {
                deleteQuietly(r, fileUri);
                return null;
            }
            try (FileInputStream in = new FileInputStream(src)) {
                final byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = in.read(buf)) != -1) out.write(buf, 0, n);
            }
            out.flush();
            out.close();
            out = null;
            return currentLabel(ctx) + "/" + unique;
        } catch (Exception e) {
            try {
                if (out != null) out.close();
            } catch (Exception ignored) {
            }
            if (fileUri != null) deleteQuietly(ctx.getContentResolver(), fileUri);
            return null;
        }
    }

    private static void deleteQuietly(ContentResolver r, Uri uri) {
        try {
            DocumentsContract.deleteDocument(r, uri);
        } catch (Exception ignored) {
        }
    }

    /** 目录里已有同名文件时加「 (n)」后缀 */
    private static String uniqueName(ContentResolver r, Uri tree, String parentId, String name) {
        final Set<String> existing = new HashSet<>();
        Cursor c = null;
        try {
            final Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, parentId);
            c = r.query(children, new String[] { DocumentsContract.Document.COLUMN_DISPLAY_NAME }, null, null, null);
            if (c != null) {
                while (c.moveToNext()) {
                    final String n = c.getString(0);
                    if (n != null) existing.add(n);
                }
            }
        } catch (Exception ignored) {
        } finally {
            if (c != null) {
                try {
                    c.close();
                } catch (Exception ignored) {
                }
            }
        }
        if (!existing.contains(name)) return name;
        final int dot = name.lastIndexOf('.');
        final String stem = dot > 0 ? name.substring(0, dot) : name;
        final String ext = dot > 0 ? name.substring(dot) : "";
        int seq = 1;
        while (existing.contains(stem + " (" + seq + ")" + ext)) seq++;
        return stem + " (" + seq + ")" + ext;
    }

    private static String mimeOf(String name) {
        final String n = name.toLowerCase();
        if (n.endsWith(".zip")) return "application/zip";
        if (n.endsWith(".rar")) return "application/x-rar-compressed";
        if (n.endsWith(".7z")) return "application/x-7z-compressed";
        if (n.endsWith(".pdf")) return "application/pdf";
        if (n.endsWith(".apk")) return "application/vnd.android.package-archive";
        if (n.endsWith(".mp3")) return "audio/mpeg";
        if (n.endsWith(".mp4")) return "video/mp4";
        if (n.endsWith(".png")) return "image/png";
        if (n.endsWith(".jpg") || n.endsWith(".jpeg")) return "image/jpeg";
        if (n.endsWith(".txt")) return "text/plain";
        return "application/octet-stream";
    }
}
