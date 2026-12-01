package app.dirkstodo;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Keeps one JSON file in a folder the user chose through the Storage Access
 * Framework.
 *
 * <p>This is deliberately not a backup history: {@link #writeBackup} always
 * replaces the same child document, so the folder holds exactly the latest
 * copy. The tree URI and its persistable grant are stored in
 * SharedPreferences, so no storage permission is needed in the manifest.
 */
@CapacitorPlugin(name = "Backup")
public class BackupPlugin extends Plugin {

    private static final String PREFS_NAME = "dirkstodo_backup";
    private static final String PREF_TREE_URI = "tree_uri";
    private static final String BACKUP_FILE_NAME = "dirks-todo-data.json";
    private static final String BACKUP_MIME_TYPE = "application/json";
    private static final int MAX_BACKUP_BYTES = 20 * 1024 * 1024;

    @PluginMethod
    public void pickFolder(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addFlags(
            Intent.FLAG_GRANT_READ_URI_PERMISSION
                | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
        );
        try {
            startActivityForResult(call, intent, "folderPicked");
        } catch (Exception exception) {
            call.reject("Could not open the folder picker", exception);
        }
    }

    @ActivityCallback
    private void folderPicked(PluginCall call, ActivityResult result) {
        if (call == null) {
            return;
        }
        if (result.getResultCode() != Activity.RESULT_OK) {
            call.reject("No folder was chosen");
            return;
        }
        Intent data = result.getData();
        Uri treeUri = data != null ? data.getData() : null;
        if (treeUri == null) {
            call.reject("The folder picker returned no folder");
            return;
        }
        try {
            ContentResolver resolver = getContext().getContentResolver();
            // Keep the grant across restarts; it is tied to this app, not to
            // a broad storage permission.
            resolver.takePersistableUriPermission(
                treeUri,
                Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
            );
            prefs().edit().putString(PREF_TREE_URI, treeUri.toString()).apply();
            JSObject response = new JSObject();
            response.put("folderName", displayNameForTree(treeUri));
            call.resolve(response);
        } catch (Exception exception) {
            call.reject("Could not keep access to the chosen folder", exception);
        }
    }

    @PluginMethod
    public void writeBackup(PluginCall call) {
        String contents = call.getString("contents");
        if (contents == null) {
            call.reject("Missing backup contents");
            return;
        }
        Uri treeUri = storedTreeUri();
        if (treeUri == null) {
            call.reject("No backup folder is chosen");
            return;
        }
        try {
            ContentResolver resolver = getContext().getContentResolver();
            Uri documentUri = findBackupDocument(treeUri);
            if (documentUri == null) {
                documentUri = DocumentsContract.createDocument(
                    resolver,
                    treeUri,
                    BACKUP_MIME_TYPE,
                    BACKUP_FILE_NAME
                );
            }
            if (documentUri == null) {
                call.reject("Could not create the backup file");
                return;
            }
            byte[] bytes = contents.getBytes(StandardCharsets.UTF_8);
            // "wt" truncates an existing document instead of appending.
            try (OutputStream stream = resolver.openOutputStream(documentUri, "wt")) {
                if (stream == null) {
                    call.reject("Could not open the backup file for writing");
                    return;
                }
                stream.write(bytes);
                stream.flush();
            }
            JSObject response = new JSObject();
            response.put("bytes", bytes.length);
            call.resolve(response);
        } catch (Exception exception) {
            call.reject("Could not write the backup file", exception);
        }
    }

    @PluginMethod
    public void readBackup(PluginCall call) {
        Uri treeUri = storedTreeUri();
        if (treeUri == null) {
            call.reject("No backup folder is chosen");
            return;
        }
        try {
            Uri documentUri = findBackupDocument(treeUri);
            if (documentUri == null) {
                call.reject("No backup found");
                return;
            }
            String contents = readText(documentUri);
            if (contents == null) {
                call.reject("No backup found");
                return;
            }
            JSObject response = new JSObject();
            response.put("contents", contents);
            call.resolve(response);
        } catch (Exception exception) {
            call.reject("Could not read the backup file", exception);
        }
    }

    @PluginMethod
    public void hasFolder(PluginCall call) {
        Uri treeUri = storedTreeUri();
        JSObject response = new JSObject();
        response.put("folderName", treeUri == null ? JSONObject.NULL : displayNameForTree(treeUri));
        call.resolve(response);
    }

    @PluginMethod
    public void forgetFolder(PluginCall call) {
        try {
            Uri treeUri = storedTreeUri();
            if (treeUri != null) {
                try {
                    getContext()
                        .getContentResolver()
                        .releasePersistableUriPermission(
                            treeUri,
                            Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                        );
                } catch (SecurityException revoked) {
                    // The grant may already be gone; clearing the pref is still
                    // the right outcome.
                }
            }
            prefs().edit().remove(PREF_TREE_URI).apply();
            call.resolve();
        } catch (Exception exception) {
            call.reject("Could not forget the backup folder", exception);
        }
    }

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    private Uri storedTreeUri() {
        String raw = prefs().getString(PREF_TREE_URI, null);
        if (raw == null || raw.isEmpty()) {
            return null;
        }
        return Uri.parse(raw);
    }

    /** Resolves the single backup child document, or null when absent. */
    private Uri findBackupDocument(Uri treeUri) {
        String treeDocumentId = DocumentsContract.getTreeDocumentId(treeUri);
        Uri childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, treeDocumentId);
        String[] projection = {
            DocumentsContract.Document.COLUMN_DOCUMENT_ID,
            DocumentsContract.Document.COLUMN_DISPLAY_NAME,
        };
        try (Cursor cursor = getContext().getContentResolver().query(childrenUri, projection, null, null, null)) {
            if (cursor == null) {
                return null;
            }
            while (cursor.moveToNext()) {
                String documentId = cursor.getString(0);
                String displayName = cursor.getString(1);
                if (documentId != null && BACKUP_FILE_NAME.equals(displayName)) {
                    return DocumentsContract.buildDocumentUriUsingTree(treeUri, documentId);
                }
            }
        }
        return null;
    }

    private String readText(Uri documentUri) throws IOException {
        ContentResolver resolver = getContext().getContentResolver();
        try (InputStream stream = resolver.openInputStream(documentUri)) {
            if (stream == null) {
                return null;
            }
            ByteArrayOutputStream buffer = new ByteArrayOutputStream();
            byte[] chunk = new byte[8192];
            int read;
            while ((read = stream.read(chunk)) != -1) {
                buffer.write(chunk, 0, read);
                if (buffer.size() > MAX_BACKUP_BYTES) {
                    throw new IOException("The backup file is larger than 20 MB");
                }
            }
            return new String(buffer.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    /**
     * Prefers the provider's display name and falls back to the last path
     * segment of the tree document id for providers that do not answer.
     */
    private String displayNameForTree(Uri treeUri) {
        try {
            String documentId = DocumentsContract.getTreeDocumentId(treeUri);
            if (documentId != null) {
                Uri documentUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, documentId);
                String[] projection = { DocumentsContract.Document.COLUMN_DISPLAY_NAME };
                try (Cursor cursor = getContext().getContentResolver().query(documentUri, projection, null, null, null)) {
                    if (cursor != null && cursor.moveToFirst()) {
                        String name = cursor.getString(0);
                        if (name != null && !name.trim().isEmpty()) {
                            return name;
                        }
                    }
                }
                int colon = documentId.indexOf(':');
                String path = colon >= 0 ? documentId.substring(colon + 1) : documentId;
                int slash = path.lastIndexOf('/');
                String segment = slash >= 0 ? path.substring(slash + 1) : path;
                if (!segment.trim().isEmpty()) {
                    return segment;
                }
            }
        } catch (Exception ignored) {
            // Fall through to the generic label.
        }
        return "Selected folder";
    }
}
