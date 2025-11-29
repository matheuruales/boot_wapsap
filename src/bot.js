// whatsapp-bot/src/bot.js
import makeWASocket, { useMultiFileAuthState } from "@whiskeysockets/baileys";
import qrcode from "qrcode-terminal";
import path from "path";
import fse from "fs-extra";

import { SESSION_DIR, PROFILES_DIR, APP_NAME } from "./config.js";
import { handleMessage } from "./handlers/messageHandler.js";

async function main() {
  // ---------- Setup ----------
  fse.ensureDirSync(path.resolve(SESSION_DIR));
  fse.ensureDirSync(path.resolve(PROFILES_DIR));

  const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);
  const sock = makeWASocket({ auth: state });
  sock.ev.on("creds.update", saveCreds);

  // ---------- Eventos de conexión ----------
  sock.ev.on("connection.update", (update) => {
    const { qr, connection, lastDisconnect } = update;
    if (qr) {
      console.log("🔑 Escanea este código QR para conectar WhatsApp:");
      qrcode.generate(qr, { small: true });
    }
    if (connection === "open") console.log("✅ Conectado correctamente a WhatsApp");
    if (connection === "close") {
      console.error("❌ Conexión cerrada", lastDisconnect?.error?.message);
      console.log("Reinicia el bot para reconectar.");
      // Consider adding reconnection logic here if needed
    }
  });

  console.log(`🤖 ${APP_NAME} escuchando mensajes de WhatsApp...`);

  // ---------- Manejo de mensajes ----------
  sock.ev.on("messages.upsert", async (mUp) => {
    const m = mUp.messages?.[0];
    if (!m || m.key?.fromMe) return;

    await handleMessage(sock, m);
  });
}

main().catch(err => console.error("❌ Error inesperado en el bot:", err));
