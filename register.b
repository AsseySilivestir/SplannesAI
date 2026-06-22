// ============================================================================
// register.b — User registration handler
//
// Exposes:
//   handleRegister($req, $res) — POST /api/auth/register
//     Body: { "username": "...", "password": "...", "displayName": "..." }
//     Returns: { "ok": true, "user": {...}, "token": "..." }
// ============================================================================

def handleRegister($req, $res) {
    if (!$req.body.username || !$req.body.password) {
        $res.status(400);
        $res.json({"ok": false, "error": "username and password are required"});
        return null;
    }

    string $username = trimStr($req.body.username);
    string $password = $req.body.password;
    string $displayName = $username;
    if ($req.body.displayName) {
        string $dn = trimStr($req.body.displayName);
        if (len($dn) > 0) { $displayName = $dn; }
    }

    if (len($username) < 3) {
        $res.status(400);
        $res.json({"ok": false, "error": "username must be at least 3 characters"});
        return null;
    }
    if (len($password) < 4) {
        $res.status(400);
        $res.json({"ok": false, "error": "password must be at least 4 characters"});
        return null;
    }

    // Check if username is taken
    list $exists = sua.sqlite.query(
        "SELECT id FROM users WHERE username = '" + esc($username) + "';"
    );
    if (len($exists) > 0) {
        $res.status(409);
        $res.json({"ok": false, "error": "Username already taken"});
        return null;
    }

    // Create user with token
    string $token = newToken();
    sua.sqlite.exec(
        "INSERT INTO users (username, password, display_name, token) VALUES ('" +
        esc($username) + "', '" + esc($password) + "', '" + esc($displayName) + "', '" + esc($token) + "');"
    );

    // Get the new user's ID
    list $rows = sua.sqlite.query(
        "SELECT id FROM users WHERE username = '" + esc($username) + "';"
    );
    number $uid = num($rows[0].id);

    print "[auth] new user registered: " + $username + " (id=" + str($uid) + ")";

    $res.status(201);
    $res.json({
        "ok": true,
        "user": {
            "id": $uid,
            "username": $username,
            "displayName": $displayName
        },
        "token": $token,
        "message": "Account created"
    });
}
