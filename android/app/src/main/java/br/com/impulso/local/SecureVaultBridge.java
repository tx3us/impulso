package br.com.impulso.local;

import android.content.Context;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.JsonReader;
import android.util.JsonToken;
import android.webkit.WebView;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.IOException;
import java.io.StringReader;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;
import java.util.function.Predicate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONException;
import org.json.JSONObject;

/** Sandbox-only rehearsal channel. Replies never include stored records or key material. */
final class SecureVaultBridge {
    private static final String OBJECT = "ImpulsoVault";
    private static final int MAX_REQUEST_CHARS = 2 * SecureVault.MAX_STATE_BYTES + 512;
    private static final int MAX_BURST = 8;
    private static final double TOKENS_PER_MS = 4.0 / 1000;
    private static final Pattern ID = Pattern.compile("[A-Za-z0-9_-]{1,64}");
    private static final Pattern ID_PREFIX = Pattern.compile("^\\s*\\{\\s*\"id\"\\s*:\\s*\"([A-Za-z0-9_-]{1,64})\"");

    // Keep in sync with restorejournal.js. Only entries managed by its restore
    // transaction participate in this rehearsal.
    private static final Set<String> RECORD_KEYS = Collections.unmodifiableSet(new HashSet<>(Arrays.asList(
        "impulso-v1", "impulso-goals-v1", "impulso-routine-v1", "impulso-agenda-v1",
        "impulso-study-v1", "impulso-journey-v1", "impulso-discipline-v1", "impulso-gym-v1",
        "impulso-lifemap-v1", "impulso-challenges-v1", "impulso-care-v1", "impulso-nofap-v1",
        "impulso-finance-v1", "impulso-journal-v1", "impulso-moneyplan-v1", "impulso-reminders-v1",
        "impulso-preferences-v1", "impulso-career-v1", "impulso-knowledge-v1", "impulso-finance-coach-v1",
        "impulso-financial-future-v1", "impulso-spending-v1", "impulso-recovery-v1", "impulso-ritual-v1",
        "impulso-spiritual-v1"
    )));

    private final SecureVault vault;
    private final Predicate<WebView> validPage;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private volatile boolean closed;
    // These fields are only accessed on the WebView's UI thread.
    private boolean busy;
    private long lastRefill = SystemClock.elapsedRealtime();
    private double tokens = MAX_BURST;

    private SecureVaultBridge(Context context, Predicate<WebView> validPage) {
        this.vault = new SecureVault(context.getApplicationContext());
        this.validPage = validPage;
    }

    static SecureVaultBridge install(Context context, WebView web, String origin,
                                     Predicate<Uri> trustedOrigin, Predicate<WebView> validPage) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return null;
        SecureVaultBridge bridge = new SecureVaultBridge(context, validPage);
        try {
            WebViewCompat.addWebMessageListener(web, OBJECT, Collections.singleton(origin),
                (view, message, sourceOrigin, isMainFrame, reply) -> {
                    if (!isMainFrame || !bridge.isActive(view) || !trustedOrigin.test(sourceOrigin)) return;
                    String raw;
                    try {
                        raw = message.getData();
                    } catch (IllegalStateException e) {
                        raw = null;
                    }
                    bridge.receive(view, raw, reply);
                });
        } catch (RuntimeException e) {
            bridge.close(null);
            return null;
        }
        return bridge;
    }

    private boolean isActive(WebView view) {
        return !closed && validPage.test(view);
    }

    private boolean takePermit() {
        long now = SystemClock.elapsedRealtime();
        tokens = Math.min(MAX_BURST, tokens + (now - lastRefill) * TOKENS_PER_MS);
        lastRefill = now;
        if (tokens < 1.0) return false;
        tokens -= 1.0;
        return true;
    }

    private void receive(WebView view, String raw, JavaScriptReplyProxy reply) {
        String id = leadingId(raw);
        if (busy) {
            send(view, reply, failure(id, "BUSY"));
            return;
        }
        if (!takePermit()) {
            send(view, reply, failure(id, "RATE_LIMITED"));
            return;
        }
        if (raw == null || raw.isEmpty()) {
            send(view, reply, failure(id, "INVALID_REQUEST"));
            return;
        }
        if (raw.length() > MAX_REQUEST_CHARS) {
            send(view, reply, failure(id, "TOO_LARGE"));
            return;
        }
        busy = true;
        try {
            worker.execute(() -> {
                if (closed) return;
                JSONObject response = process(raw, id);
                ui.post(() -> {
                    busy = false;
                    send(view, reply, response);
                });
            });
        } catch (RejectedExecutionException e) {
            busy = false;
            send(view, reply, failure(id, "IO"));
        }
    }

    private static String leadingId(String raw) {
        if (raw == null) return "";
        // Correlate early failures without decoding the potentially large snapshot on UI.
        Matcher matcher = ID_PREFIX.matcher(raw);
        matcher.region(0, Math.min(raw.length(), 160));
        return matcher.find() ? matcher.group(1) : "";
    }

    private JSONObject process(String raw, String id) {
        try {
            Request request = parseRequest(raw);
            id = request.id;
            if (request.snapshot != null) validateSnapshot(request.snapshot);
            if (closed) return failure(id, "IO");
            SecureVault.Snapshot snapshot;
            if ("stage".equals(request.op)) {
                snapshot = vault.compareAndSet(request.revision, request.snapshot);
            } else {
                snapshot = vault.read();
            }
            Boolean matches = "verify".equals(request.op) ? request.snapshot.equals(snapshot.body) : null;
            return success(id, snapshot.revision, matches);
        } catch (InvalidRequest e) {
            return failure(id, e.code);
        } catch (SecureVault.VaultException e) {
            return failure(id, e.code.name());
        } catch (RuntimeException e) {
            return failure(id, "IO");
        }
    }

    private static Request parseRequest(String raw) throws InvalidRequest {
        try (JsonReader json = new JsonReader(new StringReader(raw))) {
            if (json.peek() != JsonToken.BEGIN_OBJECT) throw new InvalidRequest("INVALID_REQUEST");
            json.beginObject();
            String id = null, op = null, revision = null, snapshot = null;
            while (json.hasNext()) {
                String key = json.nextName();
                if (json.peek() != JsonToken.STRING) throw new InvalidRequest("INVALID_REQUEST");
                switch (key) {
                    case "id":
                        if (id != null) throw new InvalidRequest("INVALID_REQUEST");
                        id = json.nextString();
                        break;
                    case "op":
                        if (op != null) throw new InvalidRequest("INVALID_REQUEST");
                        op = json.nextString();
                        break;
                    case "revision":
                        if (revision != null) throw new InvalidRequest("INVALID_REQUEST");
                        revision = json.nextString();
                        break;
                    case "snapshot":
                        if (snapshot != null) throw new InvalidRequest("INVALID_REQUEST");
                        snapshot = json.nextString();
                        break;
                    default:
                        throw new InvalidRequest("INVALID_REQUEST");
                }
            }
            json.endObject();
            if (json.peek() != JsonToken.END_DOCUMENT || id == null || !ID.matcher(id).matches()) {
                throw new InvalidRequest("INVALID_REQUEST");
            }
            if ("status".equals(op) && revision == null && snapshot == null) {
                return new Request(id, op, 0, null);
            }
            if ("verify".equals(op) && revision == null && snapshot != null) {
                return new Request(id, op, 0, snapshot);
            }
            if ("stage".equals(op) && revision != null && snapshot != null &&
                revision.matches("0|[1-9][0-9]{0,18}")) {
                return new Request(id, op, Long.parseLong(revision), snapshot);
            }
            throw new InvalidRequest("INVALID_REQUEST");
        } catch (IOException | IllegalStateException | NumberFormatException e) {
            throw new InvalidRequest("INVALID_REQUEST");
        }
    }

    private static void validateSnapshot(String raw) throws InvalidRequest {
        if (raw.length() > SecureVault.MAX_STATE_BYTES ||
            raw.getBytes(StandardCharsets.UTF_8).length > SecureVault.MAX_STATE_BYTES) {
            throw new InvalidRequest("TOO_LARGE");
        }
        try (JsonReader json = new JsonReader(new StringReader(raw))) {
            json.beginObject();
            boolean version = false, records = false;
            int[] budget = {250000};
            while (json.hasNext()) {
                String key = json.nextName();
                if ("version".equals(key) && !version && json.peek() == JsonToken.NUMBER &&
                    "1".equals(json.nextString())) {
                    version = true;
                } else if ("records".equals(key) && !records && json.peek() == JsonToken.BEGIN_OBJECT) {
                    records = true;
                    json.beginObject();
                    Set<String> seen = new HashSet<>();
                    while (json.hasNext()) {
                        String record = json.nextName();
                        if (!RECORD_KEYS.contains(record) || !seen.add(record) || json.peek() != JsonToken.STRING) {
                            throw new InvalidRequest("INVALID_STATE");
                        }
                        validateRecord(json.nextString(), budget);
                    }
                    json.endObject();
                } else {
                    throw new InvalidRequest("INVALID_STATE");
                }
            }
            json.endObject();
            if (!version || !records || json.peek() != JsonToken.END_DOCUMENT) {
                throw new InvalidRequest("INVALID_STATE");
            }
        } catch (IOException | IllegalStateException e) {
            throw new InvalidRequest("INVALID_STATE");
        }
    }

    // Validate the embedded JSON without changing its original bytes. This is a
    // structural check, not a replacement for the module validators at migration.
    private static void validateRecord(String raw, int[] budget) throws InvalidRequest {
        try (JsonReader json = new JsonReader(new StringReader(raw))) {
            JsonToken root = json.peek();
            if (root != JsonToken.BEGIN_OBJECT && root != JsonToken.BEGIN_ARRAY)
                throw new InvalidRequest("INVALID_STATE");
            validateValue(json, 0, budget);
            if (json.peek() != JsonToken.END_DOCUMENT) throw new InvalidRequest("INVALID_STATE");
        } catch (IOException | IllegalStateException e) {
            throw new InvalidRequest("INVALID_STATE");
        }
    }

    private static void validateValue(JsonReader json, int depth, int[] budget) throws IOException, InvalidRequest {
        if (depth > 32 || --budget[0] < 0) throw new InvalidRequest("INVALID_STATE");
        switch (json.peek()) {
            case BEGIN_OBJECT:
                json.beginObject();
                Set<String> names = new HashSet<>();
                while (json.hasNext()) {
                    String name = json.nextName();
                    if (names.size() >= 20000 || name.length() > 262144 ||
                        "__proto__".equals(name) || "constructor".equals(name) ||
                        "prototype".equals(name) || !names.add(name))
                        throw new InvalidRequest("INVALID_STATE");
                    validateValue(json, depth + 1, budget);
                }
                json.endObject();
                break;
            case BEGIN_ARRAY:
                json.beginArray();
                int count = 0;
                while (json.hasNext()) {
                    if (++count > 20000) throw new InvalidRequest("INVALID_STATE");
                    validateValue(json, depth + 1, budget);
                }
                json.endArray();
                break;
            case STRING:
                if (json.nextString().length() > 262144) throw new InvalidRequest("INVALID_STATE");
                break;
            case NUMBER:
                if (!Double.isFinite(json.nextDouble())) throw new InvalidRequest("INVALID_STATE");
                break;
            case BOOLEAN:
                json.nextBoolean();
                break;
            case NULL:
                json.nextNull();
                break;
            default:
                throw new InvalidRequest("INVALID_STATE");
        }
    }

    private void send(WebView view, JavaScriptReplyProxy reply, JSONObject response) {
        if (!isActive(view) || !WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return;
        try {
            reply.postMessage(response.toString());
        } catch (RuntimeException ignored) {
            // The originating frame may have already been destroyed.
        }
    }

    private static JSONObject success(String id, long revision, Boolean matches) {
        JSONObject result = new JSONObject();
        try {
            result.put("id", id);
            result.put("ok", true);
            result.put("revision", Long.toString(revision));
            if (matches != null) result.put("matches", matches);
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
        return result;
    }

    private static JSONObject failure(String id, String code) {
        JSONObject result = new JSONObject();
        try {
            result.put("id", id);
            result.put("ok", false);
            result.put("error", code);
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
        return result;
    }

    void close(WebView view) {
        closed = true;
        worker.shutdown();
        if (view != null && WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            try {
                WebViewCompat.removeWebMessageListener(view, OBJECT);
            } catch (RuntimeException ignored) {
                // The WebView is being destroyed by its owner.
            }
        }
    }

    private static final class Request {
        final String id, op, snapshot;
        final long revision;

        Request(String id, String op, long revision, String snapshot) {
            this.id = id;
            this.op = op;
            this.revision = revision;
            this.snapshot = snapshot;
        }
    }

    private static final class InvalidRequest extends Exception {
        final String code;

        InvalidRequest(String code) {
            this.code = code;
        }
    }
}
