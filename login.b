// ============================================================================
// login.b — Authentication: login, me, logout, and the authUser middleware
//
// Exposes:
//   authUser($req)            — extract & validate Bearer token, return user dict or null
//   handleLogin($req, $res)   — POST /api/auth/login
//   handleMe($req, $res)      — GET  /api/auth/me
//   handleLogout($req, $res)  — POST /api/auth/logout
// ============================================================================

// ─── authUser — middleware helper ───────────────────────────────────
// Reads "Authorization: Bearer <token>" from the request headers,
// looks up the user, and returns a dict {id, username, displayName}
// or null if not authenticated.
def authUser($req) {
    dict $hdrs = $req.headers;
    string $auth = "";
    if ($hdrs.authorization) { $auth = $hdrs.authorization; }
    if (len($auth) < 8) { return null; }

    // Expect "Bearer <token>"
    string $tok = substr($auth, 7);
    if (len($tok) == 0) { return null; }

    list $rows = sua.sqlite.query(
        "SELECT id, username, display_name FROM users WHERE token = '" + esc($tok) + "';"
    );
    if (len($rows) == 0) { return null; }

    dict $u = {
        "id": num($rows[0].id),
        "username": $rows[0].username,
        "displayName": $rows[0].display_name
    };
    return $u;
}

// ─── handleLogin — POST /api/auth/login ─────────────────────────────
def handleLogin($req, $res) {
    if (!$req.body.username || !$req.body.password) {
        $res.status(400);
        $res.json({"ok": false, "error": "username and password are required"});
        return null;
    }

    string $username = trimStr($req.body.username);
    string $password = $req.body.password;

    list $rows = sua.sqlite.query(
        "SELECT id, username, display_name, password, token FROM users WHERE username = '" + esc($username) + "';"
    );

    if (len($rows) == 0) {
        $res.status(401);
        $res.json({"ok": false, "error": "Invalid username or password"});
        return null;
    }

    if ($rows[0].password != $password) {
        $res.status(401);
        $res.json({"ok": false, "error": "Invalid username or password"});
        return null;
    }

    // Issue a new token if none exists
    string $token = $rows[0].token;
    if (!$token || len($token) == 0) {
        $token = newToken();
        sua.sqlite.exec(
            "UPDATE users SET token = '" + esc($token) + "' WHERE id = " + str($rows[0].id) + ";"
        );
    }

    print "[auth] user logged in: " + $username;

    $res.json({
        "ok": true,
        "user": {
            "id": num($rows[0].id),
            "username": $rows[0].username,
            "displayName": $rows[0].display_name
        },
        "token": $token
    });
}

// ─── handleMe — GET /api/auth/me ────────────────────────────────────
def handleMe($req, $res) {
    dict $me = authUser($req);
    if (!$me) {
        $res.status(401);
        $res.json({"ok": false, "error": "Not authenticated"});
        return null;
    }
    $res.json({"ok": true, "user": $me});
}

// ─── handleLogout — POST /api/auth/logout ───────────────────────────
def handleLogout($req, $res) {
    dict $me = authUser($req);
    if (!$me) {
        $res.status(401);
        $res.json({"ok": false, "error": "Not authenticated"});
        return null;
    }
    // Clear the token
    sua.sqlite.exec("UPDATE users SET token = NULL WHERE id = " + str($me.id) + ";");
    print "[auth] user logged out: " + $me.username;
    $res.json({"ok": true, "message": "Logged out"});
}
