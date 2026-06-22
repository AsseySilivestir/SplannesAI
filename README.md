# SplannesAI

> An AI chatbot built with the **Bantu programming language**, the **Sua** web framework, and **SQLite** memory.

SplannesAI is a full-stack AI chatbot where the entire backend is written in [Bantu](https://github.com/AsseySilivestir/Bantu) — a high-level, dynamically-typed programming language implemented as a tree-walking interpreter in C++17. The backend uses Bantu's built-in **Sua** framework (Express-like HTTP server, SQLite driver, libcurl HTTP client) and persists every conversation turn in **SQLite**.

The frontend is hand-rolled **HTML + CSS + vanilla JS** with a stunning dark, glassmorphic, gradient-orb aesthetic.

Deployed to **Render** via a multi-stage **Docker** build that compiles the Bantu interpreter from source inside Ubuntu 22.04 — guaranteeing ABI compatibility with the runtime image.

---

## ✨ Features

- 🧠 **AI chat with persistent memory** — every message is saved in SQLite, surviving restarts
- 🟣 **Built with Bantu** — the entire backend is `server.b`, no Python, no Node, no Go
- ⚡ **Sua framework** — Bantu's built-in HTTP server + SQLite driver + HTTP client
- 🆓 **Free AI brain** — uses [Pollinations.ai](https://pollinations.ai), a free keyless AI text API (no API key required)
- 🎨 **Stunning UI** — dark space theme with animated gradient orbs, glassmorphism, gradient text, typing indicator, markdown rendering
- 📱 **Responsive** — sidebar collapses on mobile, safe-area aware on iOS
- 🗄️ **Conversation history** — load previous chats on page reload
- 🩺 **Health check** — `/api/health` endpoint used by Render for uptime monitoring
- 🐳 **Docker + Render ready** — multi-stage build, render.yaml blueprint included

---

## 🏗️ Architecture

```
┌──────────────────────────────────────────────────────┐
│                    Browser (Frontend)                │
│  index.html · css/style.css · js/app.js              │
│  Vanilla JS · fetch() · markdown-lite renderer       │
└──────────────────────┬───────────────────────────────┘
                       │ HTTP JSON
                       ▼
┌──────────────────────────────────────────────────────┐
│              Bantu Backend (server.b)                │
│  ┌──────────────────────────────────────────────┐    │
│  │ Sua HTTP Server (built into Bantu)           │    │
│  │  • GET  /api/health                          │    │
│  │  • GET  /api/info                            │    │
│  │  • GET  /api/history                         │    │
│  │  • POST /api/chat        ←→ AI call          │    │
│  │  • POST /api/clear                           │    │
│  │  • static ./public      ← serves frontend    │    │
│  └────────────────┬─────────────────────────────┘    │
│                   │                                  │
│  ┌────────────────▼─────────────┐  ┌───────────────┐ │
│  │  sua.sqlite (SQLite driver)  │  │ sua.http.post │ │
│  │  /data/splannesai.db         │  │ (libcurl)     │ │
│  │  • messages table            │  │       │       │ │
│  │  • sessions table            │  └───────┼───────┘ │
│  └──────────────────────────────┘          │         │
└────────────────────────────────────────────┼─────────┘
                                            ▼
                              ┌──────────────────────────┐
                              │ Pollinations.ai (free)   │
                              │ POST https://            │
                              │   text.pollinations.ai/  │
                              │ Returns AI reply         │
                              └──────────────────────────┘
```

---

## 📁 Project Structure

```
splannesai/
├── server.b                  # Bantu backend (HTTP + SQLite + AI)
├── bantu.json                # Bantu project manifest
├── public/                   # Static frontend (served by Bantu)
│   ├── index.html            # Chat UI shell
│   ├── css/
│   │   └── style.css         # Stunning dark theme
│   └── js/
│       └── app.js            # Chat logic, markdown render, fetch
├── bantu-src/                # Bantu interpreter source (C++17)
│   └── compiler/             # Build with ./build.sh
├── Dockerfile                # Multi-stage: build Bantu → run app
├── render.yaml               # Render blueprint
├── .dockerignore
├── .gitignore
└── README.md
```

---

## 🚀 Run Locally

### Option A — Native (Linux x86-64)

Prerequisites: `libsqlite3-0`, `libcurl4`, `ca-certificates`.

```bash
# Build Bantu from source (one-time, ~30s)
cd bantu-src/compiler
chmod +x build.sh
./build.sh
sudo cp build/bantu /usr/local/bin/bantu

# Back to project root, run the app
cd ../..
bantu run server.b
```

Open <http://localhost:8080>.

### Option B — Docker (cross-platform)

```bash
docker build -t splannesai .
docker run -p 8080:8080 -v $(pwd)/data:/data splannesai
```

Open <http://localhost:8080>.

---

## 🔌 API Reference

| Method | Path             | Description                              |
|--------|------------------|------------------------------------------|
| GET    | `/api/health`    | Health check (used by Render monitoring) |
| GET    | `/api/info`      | Bot identity info                        |
| GET    | `/api/history`   | Return all stored chat messages          |
| POST   | `/api/chat`      | Send `{message}`, get `{reply}`          |
| POST   | `/api/clear`     | Wipe conversation history                |

### Example: send a chat

```bash
curl -X POST http://localhost:8080/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message":"Who are you?"}'
```

Response:

```json
{
  "ok": true,
  "reply": "I'm SplannesAI! I was built with the Bantu programming language...",
  "role": "assistant",
  "model": "openai"
}
```

---

## 🧠 The System Prompt

The AI is taught its identity via a system prompt injected on every request:

> You are **SplannesAI**, a helpful, friendly, and knowledgeable AI assistant.
> Your name is SplannesAI. You were created using the **Bantu programming
> language** — a high-level, dynamically-typed language implemented as a
> tree-walking interpreter in C++17. Your backend runs on the **Sua** web
> framework and you persist your conversation memory in **SQLite**…
>
> When asked who you are or what you are made with, proudly say your name is
> SplannesAI and that you are built with the Bantu programming language, the
> Sua framework, and SQLite.

The prompt is sent along with the last 12 messages from SQLite as conversation context, so SplannesAI remembers what you talked about.

---

## 🆓 Why Pollinations.ai?

Bantu's `sua.http` client supports `get/post/put/patch/delete` but doesn't allow custom `Authorization` headers — which rules out most commercial AI APIs (OpenAI, Anthropic, etc.) that require `Authorization: Bearer <key>`.

[Pollinations.ai](https://pollinations.ai) is a **free, keyless** AI text API. You just POST a messages array and get back the assistant's reply as plain text. Perfect for Bantu.

If you want to swap in a different provider later, edit `callAI()` in `server.b`.

---

## ☁️ Deploy on Render

This repo includes a `render.yaml` blueprint for one-click deployment.

### Steps

1. Push this repo to GitHub.
2. Go to <https://render.com> → **New +** → **Blueprint**
3. Select your GitHub repo. Render auto-detects `render.yaml`.
4. Click **Apply**. Render will:
   - Build the Docker image (multi-stage: compiles Bantu from source, ~3 minutes)
   - Provision a 1 GB persistent disk at `/data` for SQLite
   - Start the container with `bantu run server.b`
   - Health-check `GET /api/health` every few seconds
5. Your bot goes live at `https://splannesai.onrender.com` (or whatever you name it).

### Manual deploy (no blueprint)

1. **New +** → **Web Service**
2. Connect your GitHub repo
3. Runtime: **Docker**
4. Plan: **Free**
5. Health check path: `/api/health`
6. Add a **disk**: mount path `/data`, size 1 GB
7. Click **Create Web Service**

---

## 🛠️ Customization

| Want to…              | Edit…                                          |
|-----------------------|------------------------------------------------|
| Change the bot's name | `$SYSTEM_PROMPT` and `handleInfo()` in `server.b` |
| Change the AI model   | `$AI_MODEL` in `server.b` (try `mistral`, `llama`, `gemini`) |
| Tweak the look        | `public/css/style.css`                          |
| Add new API routes    | Register them in `server.b` via `sua.server.*` |
| Add more history      | Change `$MAX_HISTORY` (default 12)             |

---

## 🧪 Tech Stack

| Layer       | Tech                                              |
|-------------|---------------------------------------------------|
| Backend     | **Bantu v1.2.2** (C++17 tree-walking interpreter) |
| Framework   | **Sua** (built into Bantu: HTTP server, SQLite, HTTP client) |
| Database    | **SQLite 3** (via `sua.sqlite`)                   |
| AI brain    | **Pollinations.ai** (free, keyless text API)      |
| Frontend    | HTML5, CSS3 (custom), Vanilla JS (no framework)   |
| Fonts       | Outfit, Space Grotesk, JetBrains Mono (Google Fonts) |
| Icons       | Font Awesome 6                                    |
| Deploy      | **Render** (Docker, free tier, 1 GB disk)         |
| Container   | **Docker** multi-stage, Ubuntu 22.04 base         |

---

## 📜 License

MIT — see source. Bantu language © its authors.

---

Built with the Bantu programming language. 🟣
