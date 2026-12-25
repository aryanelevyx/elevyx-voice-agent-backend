import { createServer } from "node:http";
import { parse } from "node:url";
import { WebSocketServer, WebSocket } from "ws";
import dotenv from "dotenv";
import {
  MAYA_SYSTEM_INSTRUCTION,
  MAYA_TOOL_DECLARATIONS,
  executeMayaTool,
} from "./mayaConfig.mjs";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const port = Number(process.env.PORT || 8080);
const defaultModel =
  process.env.GEMINI_LIVE_MODEL || "models/gemini-3.1-flash-live-preview";
const defaultVoice = process.env.GEMINI_VOICE_NAME || "Aoede";

function sendJson(ws, payload) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

const server = createServer((req, res) => {
  const { pathname } = parse(req.url || "/", true);
  if (pathname === "/" || pathname === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        status: "ok",
        service: "elevyx-voice-agent-backend",
        wsPaths: ["/ws", "/bayut/ws"],
      })
    );
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not Found" }));
});

const wss = new WebSocketServer({ noServer: true });

server.on("upgrade", (req, socket, head) => {
  const { pathname, query } = parse(req.url || "/", true);
  if (pathname === "/ws" || pathname === "/bayut/ws") {
    wss.handleUpgrade(req, socket, head, (clientWs) => {
      wss.emit("connection", clientWs, req, query);
    });
  } else {
    socket.destroy();
  }
});

wss.on("connection", (clientWs, _req, query) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    sendJson(clientWs, {
      error:
        "Missing GEMINI_API_KEY. Set GEMINI_API_KEY in .env or .env.local and restart the server.",
    });
    clientWs.close(1008, "Missing GEMINI_API_KEY");
    return;
  }

  const model =
    typeof query?.model === "string" && query.model.trim()
      ? query.model.trim()
      : defaultModel;
  const initialScenario =
    typeof query?.query === "string" && query.query.trim()
      ? query.query.trim()
      : null;

  const geminiUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const geminiWs = new WebSocket(geminiUrl);
  let setupDone = false;

  geminiWs.on("open", () => {
    const setupPayload = {
      setup: {
        model,
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: defaultVoice,
              },
            },
          },
        },
        outputAudioTranscription: {},
        systemInstruction: {
          parts: [{ text: MAYA_SYSTEM_INSTRUCTION }],
        },
        tools: MAYA_TOOL_DECLARATIONS,
      },
    };
    geminiWs.send(JSON.stringify(setupPayload));
  });

  geminiWs.on("message", (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (msg.setupComplete && !setupDone) {
      setupDone = true;
      sendJson(clientWs, { setupComplete: true });

      const starterText = initialScenario
        ? `The call just connected with Alex. Alex says: "${initialScenario}"`
        : "The outbound call to Alex (owner at Marina Crown, Dubai Marina) just connected. Greet Alex warmly and introduce yourself.";

      geminiWs.send(
        JSON.stringify({
          clientContent: {
            turns: [{ role: "user", parts: [{ text: starterText }] }],
            turnComplete: true,
          },
        })
      );
      return;
    }

    if (msg.serverContent?.interrupted) {
      sendJson(clientWs, { interrupted: true });
    }

    const parts = msg.serverContent?.modelTurn?.parts || [];
    for (const part of parts) {
      if (part.inlineData?.data && part.inlineData?.mimeType?.startsWith("audio/")) {
        sendJson(clientWs, { audio: part.inlineData.data });
      }
      if (part.text) {
        sendJson(clientWs, { text: part.text });
      }
    }

    if (msg.serverContent?.outputTranscription?.text) {
      sendJson(clientWs, { text: msg.serverContent.outputTranscription.text });
    }

    if (msg.toolCall?.functionCalls?.length) {
      const functionResponses = [];

      for (const fn of msg.toolCall.functionCalls) {
        const result = executeMayaTool(fn.name, fn.args || {});
        sendJson(clientWs, {
          toolExecuted: {
            name: fn.name,
            args: fn.args || {},
            result,
          },
        });

        if (fn.name === "endCall") {
          sendJson(clientWs, { autoHangup: true });
        }

        functionResponses.push({
          id: fn.id,
          name: fn.name,
          response: { result },
        });
      }

      geminiWs.send(
        JSON.stringify({
          toolResponse: { functionResponses },
        })
      );
    }
  });

  geminiWs.on("error", (err) => {
    console.error("Gemini Live WS error:", err.message);
    sendJson(clientWs, {
      error: `Gemini Live connection error: ${err.message}`,
    });
  });

  geminiWs.on("close", (code, reason) => {
    if (clientWs.readyState === WebSocket.OPEN) {
      if (code !== 1000) {
        sendJson(clientWs, {
          error: `Gemini Live closed (${code}): ${reason.toString() || "Connection closed"}`,
        });
      }
      clientWs.close();
    }
  });

  clientWs.on("message", (data, isBinary) => {
    if (geminiWs.readyState !== WebSocket.OPEN || !setupDone) return;

    if (isBinary) {
      const base64Audio = Buffer.from(data).toString("base64");
      geminiWs.send(
        JSON.stringify({
          realtimeInput: {
            audio: {
              mimeType: "audio/pcm;rate=16000",
              data: base64Audio,
            },
          },
        })
      );
      return;
    }

    try {
      const parsed = JSON.parse(data.toString());
      if (parsed.clientContent) {
        geminiWs.send(JSON.stringify({ clientContent: parsed.clientContent }));
      }
    } catch {
      // Ignore malformed text frames
    }
  });

  clientWs.on("close", () => {
    if (
      geminiWs.readyState === WebSocket.OPEN ||
      geminiWs.readyState === WebSocket.CONNECTING
    ) {
      geminiWs.close();
    }
  });
});

server.listen(port, () => {
  console.log(`> Elevyx Voice Agent Backend listening on port ${port}`);
});
