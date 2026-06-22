# SplannesAI v2.0

> An AI chatbot built with the **Bantu programming language**, the **Sua** web framework, and **SQLite** memory — now with **user accounts**, **multi-model chat**, **image generation**, and **voice I/O**.

SplannesAI is a full-stack AI chatbot where the entire backend is written in [Bantu](https://github.com/AsseySilivestir/Bantu) — a high-level, dynamically-typed programming language implemented as a tree-walking interpreter in C++17. The backend uses Bantu's built-in **Sua** framework (Express-like HTTP server, SQLite driver, libcurl HTTP client) and persists every conversation turn and generated image in **SQLite**.

The frontend is hand-rolled **HTML + CSS + vanilla JS** with a stunning dark, glassmorphic, gradient-orb aesthetic.

Deployed to **Render** via a multi-stage **Docker** build that compiles the Bantu interpreter from source inside Ubuntu 22.04 — guaranteeing ABI compatibility with the runtime image.

---

## ✨ Features

### 🧠 AI Chat
- **Multi-model support** — switch between OpenAI, Mistral, Llama, and Gemini via Pollinations.ai
- **Persistent memory** — every message is saved in SQLite, surviving restarts
- **Private history** — each user has their own conversation history
- **Markdown rendering** — code blocks, lists, bold/italic, headers, links

### 👤 User Accounts
- **Register / Login / Logout** — token-based authentication
- **Private history** — each user's conversation is isolated
- **Persistent sessions** — stay logged in across page reloads

### 🎨 Image Generation
- **Text-to-image** — generate stunning images from text prompts
- **Multiple models** — Flux (high quality) and Turbo (fast)
- **Gallery** — browse your generated images, download or reuse prompts
- **Per-user gallery** — your images are saved to your account

### 🎙️ Voice I/O
- **Voice input** — tap the mic to speak your message (Web Speech API)
- **Voice output** — toggle "Read replies aloud" to hear AI responses
- **Per-message replay** — click "Read" on any AI message to hear it again
- **Browser-native** — no API keys, completely free

### 🎯 Additional
- 🆓 **100% free** — uses Pollinations.ai (keyless) and Web Speech API (browser-native)
- 📱 **Responsive** — sidebar collapses on mobile, safe-area aware on iOS
- 🩺 **Health check** — `/api/health` endpoint for uptime monitoring
- 🐳 **Docker + Render ready** — multi-stage build, render.yaml blueprint included

---

## 🏗️ Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                    Browser (Frontend)                        │
│  index.html · css/style.css · js/app.js                      │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐     │
│  │ Auth Screen  │  │ Chat View    │  │ Image View       │     │
│  │ Login/Register│ │ Messages     │  │ Gallery + Gen    │     │
│  └─────────────┘  │ Voice I/O    │  └──────────────────┘     │
│                   │ Model select │                            │
│                   └──────────────┘                            │
└────────────────────────┬─────────────────────────────────────┘
                         │ HTTP JSON + Bearer token
                         ▼
┌──────────────────────────────────────────────────────────────┐
│              Bantu Backend (modular via include)              │
│  ┌─────────────────────────────────────────────────────────┐  │
│  │ server.b — entry point, route registration              │  │
│  │  include db.b, login.b, register.b, chat.b, image.b    │  │
│  └─────────────────────────────────────────────────────────┘  │
│                                                                │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────┐ │
│  │  db.b    │ │ login.b  │ │register.b│ │  chat.b  │ │image.b│ │
│  │ schema   │ │ authUser │ │  handle  │ │ handleAI │ │ handle│ │
│  │ helpers  │ │ login    │ │ Register │ │ history  │ │ image │ │
│  │ migrate  │ │ me/logout│ │          │ │ clear    │ │ list  │ │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────┘ │
│       │            │                          │           │    │
│       ▼            ▼                          ▼           ▼    │
│  ┌──────────┐ ┌────────┐            ┌──────────────┐ ┌──────┐ │
│  │ sua.sqlite│ │ users │            │ Pollinations │ │Pollin.│ │
│  │ (SQLite)  │ │ table │            │ text API     │ │image  │ │
│  └──────────┘ └────────┘            │ (free, no key)│ │API    │ │
│                                  └──────────────┘ └──────┘ │
└──────────────────────────────────────────────────────────────┘
```

---

## 📁 Project Structure

```
splannesai/
├── server.b                  # Entry point — includes all modules, registers routes
├── db.b                      # SQLite schema, migrations, helpers (esc, jsonEscape, urlEncode...)
├── login.b                   # authUser middleware, handleLogin, handleMe, handleLogout
├── register.b                # handleRegister
├── chat.b                    # handleChat (multi-model), handleHistory, handleClear
├── image.b                   # handleImageGenerate, handleImageList
├── bantu.json                # Bantu project manifest
├── public/                   # Static frontend (served by Bantu)
│   ├── index.html            # Auth screen + chat + image UI
│   ├── css/
│   │   └── style.css         # Stunning dark theme with all new components
│   └── js/
│       └── app.js            # Auth flow, chat, voice I/O, image generation
├── bantu-src/                # Bantu interpreter source (C++17)
│   └── compiler/             # Build with ./build.sh
├── Dockerfile                # Multi-stage: build Bantu → run app
├── render.yaml               # Render blueprint
├── .dockerignore
├── .gitignore
└── README.md
```

---

## 🔌 API Reference

### Public Endpoints

| Method | Path             | Description                              |
|--------|------------------|------------------------------------------|
| GET    | `/api/health`    | Health check (used by Render monitoring) |
| GET    | `/api/info`      | Bot identity + feature info              |

### Authentication

| Method | Path                      | Description                    | Body / Auth                          |
|--------|---------------------------|--------------------------------|--------------------------------------|
| POST   | `/api/auth/register`      | Create a new account           | `{username, password, displayName?}` |
| POST   | `/api/auth/login`         | Login                          | `{username, password}`               |
| GET    | `/api/auth/me`            | Get current user               | `Authorization: Bearer <token>`      |
| POST   | `/api/auth/logout`        | Logout (clears token)          | `Authorization: Bearer <token>`      |

### Chat (auth required)

| Method | Path             | Description                        | Body                                    |
|--------|------------------|------------------------------------|-----------------------------------------|
| GET    | `/api/history`   | Get user's chat history            | —                                       |
| POST   | `/api/chat`      | Send a message, get AI reply       | `{message, model?}`                     |
| POST   | `/api/clear`     | Clear user's chat history          | —                                       |

### Images (auth required)

| Method | Path                   | Description                       | Body                                              |
|--------|------------------------|-----------------------------------|---------------------------------------------------|
| POST   | `/api/image/generate`  | Generate an image from a prompt   | `{prompt, width?, height?, model?}`               |
| GET    | `/api/image/list`      | List user's generated images      | —                                                 |

### Example: Register + Chat

```bash
# 1. Register
curl -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"alice","password":"secret","displayName":"Alice"}'
# → {"ok":true, "user":{...}, "token":"abc123..."}

# 2. Chat (use the token from step 1)
curl -X POST http://localhost:8080/api/chat \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer abc123..." \
  -d '{"message":"Who are you?","model":"mistral"}'
# → {"ok":true, "reply":"I'm SplannesAI! ...", "model":"mistral"}

# 3. Generate an image
curl -X POST http://localhost:8080/api/image/generate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer abc123..." \
  -d '{"prompt":"A sunset over Mount Kilimanjaro","model":"flux"}'
# → {"ok":true, "image":{"url":"https://image.pollinations.ai/..."}}
```

---

## 🧠 AI Models

SplannesAI supports multiple AI models via Pollinations.ai (all free, no API key):

| Model     | Provider    | Best for                         |
|-----------|-------------|----------------------------------|
| `openai`  | OpenAI      | General chat (GPT-4o mini) — default |
| `mistral` | Mistral AI  | Fast, capable responses          |
| `llama`   | Meta        | Open-source, versatile           |
| `gemini`  | Google      | Multimodal reasoning             |

Switch models in the sidebar dropdown — your preference is saved in localStorage.

## 🎨 Image Models

| Model   | Speed  | Quality    |
|---------|--------|------------|
| `flux`  | Slower | High (default) |
| `turbo` | Fast   | Good       |

---

## 🆓 Why Everything Is Free

| Feature         | Free Service Used                          |
|-----------------|--------------------------------------------|
| AI chat         | [Pollinations.ai](https://pollinations.ai) text API — free, keyless |
| Image generation| [Pollinations.ai](https://pollinations.ai) image API — free, keyless |
| Voice input     | Web Speech API (`SpeechRecognition`) — browser-native, free |
| Voice output    | Web Speech API (`speechSynthesis`) — browser-native, free |
| Database        | SQLite — embedded, free                     |
| Hosting         | Render free tier                            |

**Zero API keys. Zero paid services. Zero external dependencies beyond Bantu's built-in Sua framework.**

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

Open <http://localhost:8080>. Register a new account and start chatting.

### Option B — Docker (cross-platform)

```bash
docker build -t splannesai .
docker run -p 8080:8080 -v $(pwd)/data:/data splannesai
```

Open <http://localhost:8080>.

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
5. Your bot goes live at `https://splannesai.onrender.com`.

---

## 🛠️ Tech Stack

| Layer       | Tech                                              |
|-------------|---------------------------------------------------|
| Backend     | **Bantu v1.2.2** (C++17 tree-walking interpreter) |
| Framework   | **Sua** (built into Bantu: HTTP server, SQLite, HTTP client) |
| Database    | **SQLite 3** (via `sua.sqlite`)                   |
| AI chat     | **Pollinations.ai** text API (free, keyless)      |
| Image gen   | **Pollinations.ai** image API (free, keyless)     |
| Voice I/O   | **Web Speech API** (`SpeechRecognition` + `speechSynthesis`) |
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
