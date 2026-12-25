# Elevyx Agency Voice Agent Backend

Standalone Node.js WebSocket relay for the **Google Gemini Live API** (`BidiGenerateContent`), powering AI Consultant **Maya** for Dubai real estate owner calls.

## Endpoints
- `GET /health` — Health check (`200 OK`)
- `WS /ws` (also `/bayut/ws`) — Bidirectional audio & event stream
  - Optional query params: `?model=models/gemini-3.1-flash-live-preview&query=...`

## WebSocket Protocol
- **Client → Server**
  - Binary `Int16Array` frames (`16 kHz` mono PCM) → forwarded as `realtimeInput.audio`
  - JSON `clientContent` turns → forwarded to Gemini Live
- **Server → Client** (JSON)
  - `{ "setupComplete": true }`
  - `{ "audio": "<base64 24kHz PCM>" }`
  - `{ "text": "..." }`
  - `{ "interrupted": true }`
  - `{ "toolExecuted": { "name": "...", "args": {}, "result": {} } }`
  - `{ "autoHangup": true }`

## Setup & Run
```bash
npm install
cp .env.example .env.local
# Set GEMINI_API_KEY in .env.local
npm start
```
