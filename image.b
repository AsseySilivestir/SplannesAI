// ============================================================================
// image.b — Image generation via Pollinations.ai image API
//
// Exposes:
//   handleImageGenerate($req, $res) — POST /api/image/generate  (requires auth)
//   handleImageList($req, $res)     — GET  /api/image/list      (requires auth)
//
// Request body for /api/image/generate:
//   { "prompt": "...", "width": 1024, "height": 1024, "model": "flux" }
//
// Pollinations image API (free, keyless):
//   GET https://image.pollinations.ai/prompt/{encoded_prompt}?width=...&height=...&model=...&nologo=true&seed=...
//   Returns: image binary (JPEG/PNG). The browser loads it directly via <img>.
// ============================================================================

string $IMAGE_BASE = "https://image.pollinations.ai/prompt/";
string $DEFAULT_IMAGE_MODEL = "flux";

// ─── handleImageGenerate — POST /api/image/generate ─────────────────
def handleImageGenerate($req, $res) {
    dict $me = authUser($req);
    if (!$me) {
        $res.status(401);
        $res.json({"ok": false, "error": "Not authenticated"});
        return null;
    }

    if (!$req.body.prompt) {
        $res.status(400);
        $res.json({"ok": false, "error": "prompt is required"});
        return null;
    }

    string $prompt = trimStr($req.body.prompt);
    if (len($prompt) == 0) {
        $res.status(400);
        $res.json({"ok": false, "error": "prompt cannot be empty"});
        return null;
    }
    if (len($prompt) > 2000) {
        $res.status(400);
        $res.json({"ok": false, "error": "prompt too long (max 2000 chars)"});
        return null;
    }

    // Dimensions
    number $width = 1024;
    number $height = 1024;
    if ($req.body.width) { $width = num($req.body.width); }
    if ($req.body.height) { $height = num($req.body.height); }
    if ($width < 64) { $width = 64; }
    if ($width > 2048) { $width = 2048; }
    if ($height < 64) { $height = 64; }
    if ($height > 2048) { $height = 2048; }

    // Model
    string $model = $DEFAULT_IMAGE_MODEL;
    if ($req.body.model) {
        string $m = trimStr($req.body.model);
        if (len($m) > 0) { $model = $m; }
    }

    // Build the Pollinations image URL
    string $encoded = urlEncode($prompt);
    number $seed = random(999999);
    string $url = $IMAGE_BASE + $encoded
        + "?width=" + str($width)
        + "&height=" + str($height)
        + "&model=" + $model
        + "&nologo=true"
        + "&seed=" + str($seed);

    // Save to database
    sua.sqlite.exec(
        "INSERT INTO images (user_id, prompt, url, model, width, height) VALUES (" +
        str($me.id) + ", '" + esc($prompt) + "', '" + esc($url) + "', '" + esc($model) + "', " +
        str($width) + ", " + str($height) + ");"
    );

    // Get the insert ID
    list $rows = sua.sqlite.query(
        "SELECT id FROM images WHERE user_id = " + str($me.id) +
        " ORDER BY id DESC LIMIT 1;"
    );
    number $imgId = 0;
    if (len($rows) > 0) { $imgId = num($rows[0].id); }

    print "[image] user=" + $me.username + " prompt=" + str(len($prompt)) + " chars id=" + str($imgId);

    $res.json({
        "ok": true,
        "image": {
            "id": $imgId,
            "prompt": $prompt,
            "url": $url,
            "model": $model,
            "width": $width,
            "height": $height
        }
    });
}

// ─── handleImageList — GET /api/image/list ──────────────────────────
def handleImageList($req, $res) {
    dict $me = authUser($req);
    if (!$me) {
        $res.status(401);
        $res.json({"ok": false, "error": "Not authenticated"});
        return null;
    }

    list $rows = sua.sqlite.query(
        "SELECT id, prompt, url, model, width, height, created_at FROM images WHERE user_id = " +
        str($me.id) + " ORDER BY id DESC LIMIT 50;"
    );

    list $out = [];
    number $i = 0;
    while ($i < len($rows)) {
        dict $img = {
            "id": num($rows[$i].id),
            "prompt": $rows[$i].prompt,
            "url": $rows[$i].url,
            "model": $rows[$i].model,
            "width": num($rows[$i].width),
            "height": num($rows[$i].height),
            "createdAt": $rows[$i].created_at
        };
        $out = $out + [$img];
        $i = $i + 1;
    }

    $res.json({"ok": true, "images": $out, "count": len($out)});
}
