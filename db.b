// ============================================================================
// db.b — Database module for SplannesAI
//
// Exposes:
//   initDb()           — create tables if missing, run migrations
//   esc($s)            — escape single quotes for SQL
//   jsonEscape($s)     — escape a string for JSON
//   trimStr($s)        — trim whitespace
//   newToken()         — random 32-char hex token
//   urlEncode($s)      — percent-encode for URLs
// ============================================================================

// ─── SQL escape ─────────────────────────────────────────────────────
def esc($s) {
    if (!$s) { return ""; }
    string $out = "";
    string $c = "";
    number $i = 0;
    while ($i < len($s)) {
        $c = $s[$i];
        if ($c == "'") {
            $out = $out + "''";
        } else {
            $out = $out + $c;
        }
        $i = $i + 1;
    }
    return $out;
}

// ─── JSON string escape ─────────────────────────────────────────────
def jsonEscape($s) {
    if (!$s) { return ""; }
    string $out = "";
    string $c = "";
    number $i = 0;
    while ($i < len($s)) {
        $c = $s[$i];
        if ($c == "\"") {
            $out = $out + "\\\"";
        } else if ($c == "\\") {
            $out = $out + "\\\\";
        } else if ($c == "\n") {
            $out = $out + "\\n";
        } else if ($c == "\r") {
            $out = $out + "\\r";
        } else if ($c == "\t") {
            $out = $out + "\\t";
        } else {
            $out = $out + $c;
        }
        $i = $i + 1;
    }
    return $out;
}

// ─── Trim whitespace ────────────────────────────────────────────────
def trimStr($s) {
    if (!$s) { return ""; }
    return $s.trim();
}

// ─── Random hex token (32 chars = 128 bits) ─────────────────────────
def newToken() {
    string $t = "";
    string $hex = "0123456789abcdef";
    number $i = 0;
    while ($i < 32) {
        number $r = random(15);
        $t = $t + $hex[$r];
        $i = $i + 1;
    }
    return $t;
}

// ─── URL percent-encoder (for image prompt URLs) ────────────────────
def urlEncode($s) {
    if (!$s) { return ""; }
    string $out = "";
    string $c = "";
    number $i = 0;
    while ($i < len($s)) {
        $c = $s[$i];
        if ($c == " ") { $out = $out + "%20"; }
        else if ($c == "#") { $out = $out + "%23"; }
        else if ($c == "%") { $out = $out + "%25"; }
        else if ($c == "&") { $out = $out + "%26"; }
        else if ($c == "+") { $out = $out + "%2B"; }
        else if ($c == "?") { $out = $out + "%3F"; }
        else if ($c == "\"") { $out = $out + "%22"; }
        else if ($c == "'") { $out = $out + "%27"; }
        else if ($c == "<") { $out = $out + "%3C"; }
        else if ($c == ">") { $out = $out + "%3E"; }
        else if ($c == "\n") { $out = $out + "%0A"; }
        else if ($c == "\r") { $out = $out + "%0D"; }
        else if ($c == "/") { $out = $out + "%2F"; }
        else if ($c == "\\") { $out = $out + "%5C"; }
        else if ($c == "{") { $out = $out + "%7B"; }
        else if ($c == "}") { $out = $out + "%7D"; }
        else if ($c == "[") { $out = $out + "%5B"; }
        else if ($c == "]") { $out = $out + "%5D"; }
        else if ($c == "|") { $out = $out + "%7C"; }
        else if ($c == "^") { $out = $out + "%5E"; }
        else if ($c == "`") { $out = $out + "%60"; }
        else { $out = $out + $c; }
        $i = $i + 1;
    }
    return $out;
}

// ─── Database initialization + migrations ───────────────────────────
def initDb() {
    sua.sqlite.exec("PRAGMA journal_mode=WAL;");
    sua.sqlite.exec("PRAGMA foreign_keys=ON;");

    // Users table
    sua.sqlite.exec("CREATE TABLE IF NOT EXISTS users ("
        + "id INTEGER PRIMARY KEY AUTOINCREMENT, "
        + "username TEXT UNIQUE NOT NULL, "
        + "password TEXT NOT NULL, "
        + "display_name TEXT NOT NULL, "
        + "token TEXT, "
        + "created_at TEXT DEFAULT (datetime('now')));");

    // Messages table — one row per chat turn (user or assistant)
    sua.sqlite.exec("CREATE TABLE IF NOT EXISTS messages ("
        + "id INTEGER PRIMARY KEY AUTOINCREMENT, "
        + "user_id INTEGER, "
        + "role TEXT NOT NULL, "
        + "content TEXT NOT NULL, "
        + "model TEXT DEFAULT 'openai', "
        + "created_at TEXT DEFAULT (datetime('now')), "
        + "FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE);");

    // Migration: if old messages table exists without user_id column, add it
    list $cols = sua.sqlite.query("PRAGMA table_info(messages);");
    bool $hasUserId = false;
    bool $hasModel = false;
    number $ci = 0;
    while ($ci < len($cols)) {
        if ($cols[$ci].name == "user_id") { $hasUserId = true; }
        if ($cols[$ci].name == "model") { $hasModel = true; }
        $ci = $ci + 1;
    }
    if (!$hasUserId) {
        sua.sqlite.exec("ALTER TABLE messages ADD COLUMN user_id INTEGER;");
        print "[db] migration: added user_id column to messages";
    }
    if (!$hasModel) {
        sua.sqlite.exec("ALTER TABLE messages ADD COLUMN model TEXT DEFAULT 'openai';");
        print "[db] migration: added model column to messages";
    }
    sua.sqlite.exec("CREATE INDEX IF NOT EXISTS idx_messages_user ON messages(user_id, id);");

    // Images table — generated image history
    sua.sqlite.exec("CREATE TABLE IF NOT EXISTS images ("
        + "id INTEGER PRIMARY KEY AUTOINCREMENT, "
        + "user_id INTEGER NOT NULL, "
        + "prompt TEXT NOT NULL, "
        + "url TEXT NOT NULL, "
        + "model TEXT DEFAULT 'flux', "
        + "width INTEGER DEFAULT 1024, "
        + "height INTEGER DEFAULT 1024, "
        + "created_at TEXT DEFAULT (datetime('now')), "
        + "FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE);");
    sua.sqlite.exec("CREATE INDEX IF NOT EXISTS idx_images_user ON images(user_id, id);");

    print "[db] schema ready (users, messages, images)";
}
