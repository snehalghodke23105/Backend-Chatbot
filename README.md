# AI-Powered Chatbot Backend

A production-ready REST API backend for an AI-powered chatbot system built with Node.js, Express, MongoDB, and Claude (Anthropic) AI integration.

---

## 🏗 Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        API Layer                            │
│              Express.js + Middleware Chain                  │
│   [Helmet] [CORS] [Rate Limiter] [Morgan] [JWT Auth]        │
└────────────────────────┬────────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────────┐
│                     Route Layer                             │
│         /auth    /sessions    /chat                         │
└────────────────────────┬────────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────────┐
│                  Controller Layer                           │
│    AuthController  SessionController  ChatController        │
│          (Handles HTTP, delegates to services)              │
└────────────────────────┬────────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────────┐
│                   Service Layer                             │
│    AuthService  SessionService  ChatService  AIService      │
│          (Business logic, orchestration)                    │
└──────────┬───────────────────────────┬──────────────────────┘
           │                           │
┌──────────▼──────────┐    ┌──────────▼──────────────────────┐
│    Data Layer       │    │       AI Provider Layer          │
│    MongoDB via      │    │   Anthropic Claude / OpenAI      │
│    Mongoose Models  │    │   (+ rule-based fallback)        │
│  User, Session,     │    └─────────────────────────────────┘
│  Message            │
└─────────────────────┘
```

### Design Decisions

- **MVC + Service Layer**: Controllers stay thin; business logic lives in services; models handle data concerns
- **Provider Abstraction**: `AIService` wraps multiple providers behind a single interface — swap Claude for GPT with a single env var change
- **Graceful Fallback**: When no AI API key is configured, a rule-based fallback serves basic responses so the system stays operational
- **Stateless JWT Auth**: No server-side session storage; scales horizontally
- **Conversation Context**: Last 20 messages are passed as context on every AI call (configurable constant)

---

## 📁 Project Structure

```
chatbot-backend/
├── src/
│   ├── server.js              # Entry point, graceful shutdown
│   ├── app.js                 # Express setup, middleware, routes
│   ├── config/
│   │   └── database.js        # MongoDB connection with reconnect logic
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── chat.controller.js
│   │   └── session.controller.js
│   ├── services/
│   │   ├── ai.service.js      # Multi-provider AI abstraction
│   │   ├── auth.service.js    # Registration, login, JWT
│   │   ├── chat.service.js    # Message sending, history, streaming
│   │   └── session.service.js # CRUD for conversation sessions
│   ├── models/
│   │   ├── user.model.js      # Users with bcrypt password hashing
│   │   ├── session.model.js   # Conversation sessions
│   │   └── message.model.js   # Individual messages with token tracking
│   ├── middleware/
│   │   ├── auth.middleware.js      # JWT verification
│   │   ├── error.middleware.js     # Global error handler
│   │   └── validation.middleware.js # Joi request validation
│   ├── routes/
│   │   ├── auth.routes.js
│   │   ├── chat.routes.js
│   │   └── session.routes.js
│   └── utils/
│       ├── logger.js          # Winston multi-transport logging
│       └── response.js        # Standardized API responses
├── tests/
│   ├── auth.routes.test.js
│   └── chat.service.test.js
├── docs/
│   └── swagger.json           # OpenAPI 3.0 spec
├── Dockerfile
├── docker-compose.yml
├── .env.example
└── package.json
```

---

## 🚀 Setup Instructions

### Prerequisites
- Node.js >= 18
- MongoDB (local or Atlas)
- An AI provider API key (Anthropic, OpenAI) — optional for fallback mode

### 1. Clone and Install

```bash
git clone <your-repo-url>
cd chatbot-backend
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env`:

```env
NODE_ENV=development
PORT=3000
MONGODB_URI=mongodb://localhost:27017/chatbot_db
JWT_SECRET=your_long_random_secret_here
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...
```

### 3. Run

```bash
# Development (auto-reload)
npm run dev

# Production
npm start
```

### 4. Run with Docker

```bash
# Add your API key to .env first, then:
docker-compose up -d
```

### 5. Run Tests

```bash
npm test
# with coverage
npm test -- --coverage
```

---

## 📡 API Documentation

Full OpenAPI spec available at `GET /api/docs` when server is running.

### Base URL
```
http://localhost:3000/api/v1
```

### Authentication

All endpoints except `/auth/register` and `/auth/login` require a JWT bearer token:
```
Authorization: Bearer <token>
```

---

### Auth Endpoints

#### `POST /auth/register`
Register a new user.

**Request:**
```json
{
  "username": "johndoe",
  "email": "john@example.com",
  "password": "SecurePass1"
}
```

**Response `201`:**
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "user": { "_id": "...", "username": "johndoe", "email": "john@example.com" },
    "token": "eyJhbGci..."
  }
}
```

---

#### `POST /auth/login`
Authenticate and receive a JWT token.

**Request:**
```json
{ "email": "john@example.com", "password": "SecurePass1" }
```

**Response `200`:**
```json
{ "success": true, "data": { "user": {...}, "token": "eyJhbGci..." } }
```

---

#### `GET /auth/me` 🔒
Get current authenticated user's profile.

---

### Session Endpoints

#### `POST /sessions` 🔒
Create a new conversation session.

**Request:**
```json
{ "title": "My Chat", "systemPrompt": "You are a helpful coding assistant." }
```

**Response `201`:**
```json
{ "success": true, "data": { "session": { "_id": "...", "title": "My Chat", "messageCount": 0 } } }
```

---

#### `GET /sessions` 🔒
List sessions with pagination.

**Query params:** `page`, `limit`, `active` (boolean)

---

#### `GET /sessions/:sessionId` 🔒
Get a specific session.

---

#### `PATCH /sessions/:sessionId` 🔒
Update session title, systemPrompt, or active status.

---

#### `DELETE /sessions/:sessionId` 🔒
Delete session and all associated messages.

---

#### `DELETE /sessions/:sessionId/history` 🔒
Clear conversation messages (keep session).

---

### Chat Endpoints

#### `POST /chat/message` 🔒
Send a user message and receive an AI response synchronously.

**Request:**
```json
{
  "sessionId": "507f1f77bcf86cd799439011",
  "content": "Explain recursion in simple terms",
  "systemPrompt": "Be concise and use examples."
}
```

**Response `200`:**
```json
{
  "success": true,
  "data": {
    "userMessage": { "_id": "...", "role": "user", "content": "Explain recursion..." },
    "assistantMessage": { "_id": "...", "role": "assistant", "content": "Recursion is when a function calls itself..." },
    "usage": { "inputTokens": 42, "outputTokens": 87, "latencyMs": 820, "model": "claude-3-haiku-20240307" }
  }
}
```

**Error codes:**
| Code | Status | Meaning |
|------|--------|---------|
| `SESSION_NOT_FOUND` | 404 | Session doesn't exist or not owned by user |
| `RATE_LIMITED` | 429 | AI provider rate limit hit |
| `AI_UNAVAILABLE` | 503 | AI provider error |
| `TIMEOUT` | 503 | Request took too long |

---

#### `POST /chat/stream` 🔒
Stream the AI response using **Server-Sent Events**.

Same request body as `/chat/message`. Response is `Content-Type: text/event-stream`:

```
event: start
data: {}

event: chunk
data: {"text": "Recursion "}

event: chunk
data: {"text": "is when..."}

event: done
data: {}
```

**Client example (JavaScript):**
```javascript
const response = await fetch('/api/v1/chat/stream', {
  method: 'POST',
  headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ sessionId, content: 'Hello!' })
});
const reader = response.body.getReader();
// Read and process SSE chunks...
```

---

#### `GET /chat/history/:sessionId` 🔒
Get paginated message history for a session.

**Query params:** `page` (default 1), `limit` (default 20, max 100)

---

### Health Check

#### `GET /health`
```json
{ "success": true, "status": "healthy", "version": "1.0.0" }
```

---

## 🗄 Database Schema

### Users Collection
```
{ _id, username (unique), email (unique), password (hashed), role, isActive, lastLogin, createdAt, updatedAt }
```

### Sessions Collection
```
{ _id, userId (ref User), title, isActive, messageCount, lastMessageAt, systemPrompt, createdAt, updatedAt }
Indexes: { userId, isActive, updatedAt }
```

### Messages Collection
```
{ _id, sessionId (ref Session), userId (ref User), role, content, model, tokens{input,output}, latencyMs, isError, createdAt }
Indexes: { sessionId, createdAt }
```

---

## ⚙️ Configuration Reference

| Variable | Default | Description |
|----------|---------|-------------|
| `NODE_ENV` | `development` | Environment |
| `PORT` | `3000` | HTTP port |
| `MONGODB_URI` | — | MongoDB connection string |
| `JWT_SECRET` | — | Secret for JWT signing |
| `JWT_EXPIRES_IN` | `7d` | Token expiry |
| `AI_PROVIDER` | `anthropic` | `anthropic` or `openai` |
| `ANTHROPIC_API_KEY` | — | Anthropic API key |
| `AI_MODEL` | `claude-3-haiku-20240307` | Model identifier |
| `AI_MAX_TOKENS` | `1024` | Max tokens per response |
| `RATE_LIMIT_WINDOW_MS` | `900000` | Rate limit window (ms) |
| `RATE_LIMIT_MAX_REQUESTS` | `100` | Max requests per window |
| `LOG_LEVEL` | `info` | Winston log level |

---

## 🔒 Security Features

- **Helmet.js** — Sets secure HTTP headers (CSP, HSTS, etc.)
- **CORS** — Configurable allowed origins
- **bcrypt** — Password hashing with cost factor 12
- **Joi validation** — All inputs validated and sanitized before processing
- **JWT** — Stateless auth with configurable expiry
- **Rate limiting** — Global (100 req/15min) + stricter AI limit (20 req/min)
- **Request size limit** — 10KB body limit to prevent abuse
- **Password select: false** — Passwords never accidentally returned in queries

---

## 📊 Scaling Considerations

- **Horizontal scaling**: Stateless JWT means multiple instances can run behind a load balancer
- **AI context window**: Configurable `MAX_HISTORY_MESSAGES` constant controls how many prior messages are sent to the AI (affects cost and latency)
- **Mongoose connection pooling**: Built-in pooling handles concurrent requests efficiently
- **Separate rate limiter** for AI endpoints prevents AI cost runaway while allowing normal API usage
- **Optional Redis**: Architecture is designed to plug in Redis for caching session data and shared rate limiting across instances

---

## 📝 Assumptions

1. **Single-tenant per user**: Users can only access their own sessions and messages
2. **Conversation context**: The last 20 messages (configurable) are sent to the AI on each turn
3. **Password requirements**: Min 8 chars, must include uppercase, lowercase, and digit
4. **AI fallback**: System runs in degraded-but-functional mode without an AI key
5. **Session auto-title**: First user message is used as session title if none provided
6. **Message deletion is hard**: Deleting a session removes all messages (no soft delete for messages)
7. **Single AI model per deployment**: Model is set via env var, not per-request (security/cost control)
