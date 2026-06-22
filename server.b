// ════════════════════════════════════════════════════════════════════
//  SplannesAI — AI Chatbot (v2.0)
//  ────────────────────────────────────────────────────────────────────
//  Pure Bantu Programming Language + Sua Web Framework + SQLite
//
//  Features:
//    • User accounts (register / login / logout) with token-based auth
//    • Private conversation history per user (SQLite)
//    • Multi-model AI chat (OpenAI, Mistral, Llama, Gemini) via Pollinations
//    • Image generation via Pollinations image API
//    • Voice input/output (Web Speech API — frontend)
//    • Stunning dark-themed chat frontend
//
//  Architecture (modular via `include`):
//    db.b        — schema, migrations, helpers (esc, jsonEscape, urlEncode, ...)
//    login.b     — authUser middleware, login, me, logout
//    register.b  — registration
//    chat.b      — user-scoped chat with model selection
//    image.b     — image generation
//    server.b    — entry point (this file)
//
//  Run:    bantu run server.b
//  HTTP:   http://0.0.0.0:$PORT
//  DB:     /data/splannesai.db (Render volume) or ./splannesai.db (local)
// ════════════════════════════════════════════════════════════════════

print "═══════════════════════════════════════════";
print "  SplannesAI v2.0 — Bantu-Powered AI Chatbot";
print "  Pure Bantu + Sua + SQLite";
print "═══════════════════════════════════════════";

// ─── Configuration ───────────────────────────────────────────────────
string $envPort = env("PORT");
if (!$envPort) { $envPort = "8080"; }

string $dbPath = "/data/splannesai.db";

// Probe persistent volume; fall back to local file
dict $probe = sua.sqlite.open($dbPath);
if (!$probe.connected) {
    $dbPath = "splannesai.db";
    print "[INFO] /data not writable, using local: " + $dbPath;
} else {
    print "[INFO] Using persistent volume: " + $dbPath;
}

print "[INFO] Opening SQLite at " + $dbPath;
dict $conn = sua.sqlite.open($dbPath);
if (!$conn.connected) {
    print "[ERROR] Cannot open SQLite — aborting.";
    exit(1);
}
print "[OK] Connected to SQLite.";

// ─── Load modules ────────────────────────────────────────────────────
include "./db.b";         // helpers + initDb
include "./login.b";      // authUser, handleLogin, handleMe, handleLogout
include "./register.b";   // handleRegister
include "./chat.b";       // handleChat, handleHistory, handleClear
include "./image.b";      // handleImageGenerate, handleImageList

// ─── Initialize database ─────────────────────────────────────────────
initDb();

// ════════════════════════════════════════════════════════════════════
//  HANDLERS (server-level)
// ════════════════════════════════════════════════════════════════════

// GET /api/health — health check (no auth required)
def handleHealth($req, $res) {
    $res.json({
        "ok": true,
        "service": "SplannesAI",
        "version": "2.0.0",
        "language": "Bantu v1.2.2",
        "framework": "Sua",
        "database": "SQLite",
        "features": ["auth", "chat", "images", "voice", "multi-model"]
    });
}

// GET /api/info — bot identity info (no auth required)
def handleInfo($req, $res) {
    $res.json({
        "ok": true,
        "name": "SplannesAI",
        "language": "Bantu",
        "framework": "Sua",
        "database": "SQLite",
        "tagline": "Built with the Bantu programming language.",
        "aiProvider": "Pollinations.ai (free, keyless)",
        "chatModels": ["openai", "mistral", "llama", "gemini"],
        "imageModels": ["flux", "turbo"],
        "features": [
            "User accounts with private history",
            "Multi-model AI chat",
            "Image generation",
            "Voice input/output (Web Speech API)"
        ]
    });
}

// OPTIONS /* — CORS preflight
def handleOptions($req, $res) {
    $res.status(204);
    $res.json({});
}

// ════════════════════════════════════════════════════════════════════
//  ROUTES
// ════════════════════════════════════════════════════════════════════

// Public endpoints
sua.server.get("/api/health",              handleHealth);
sua.server.get("/api/info",                handleInfo);
sua.server.options("/*",                   handleOptions);

// Auth
sua.server.post("/api/auth/register",      handleRegister);
sua.server.post("/api/auth/login",         handleLogin);
sua.server.get("/api/auth/me",             handleMe);
sua.server.post("/api/auth/logout",        handleLogout);

// Chat (auth required — enforced inside handlers)
sua.server.get("/api/history",             handleHistory);
sua.server.post("/api/chat",               handleChat);
sua.server.post("/api/clear",              handleClear);

// Images (auth required)
sua.server.post("/api/image/generate",     handleImageGenerate);
sua.server.get("/api/image/list",          handleImageList);

print "[routes] registered 12 endpoints under /api/*";

// Serve the frontend
sua.server.static("./public");

// ─── Start server ────────────────────────────────────────────────────
print "═══════════════════════════════════════════";
print "  SplannesAI ready on port " + $envPort;
print "  Try: curl http://localhost:" + $envPort + "/api/health";
print "═══════════════════════════════════════════";

sua.server.listen(num($envPort));
