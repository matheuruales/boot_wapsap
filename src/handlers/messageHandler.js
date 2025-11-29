// whatsapp-bot/src/handlers/messageHandler.js
import { loadProfile, saveProfile } from "../state/profile.js";
import { cleanText } from "../utils.js";
import { handleCommand } from "./commandHandler.js";
import { handleConversation } from "./conversationHandler.js";

export async function handleMessage(sock, m) {
  const texto =
    m.message?.conversation ||
    m.message?.extendedTextMessage?.text ||
    m.message?.imageMessage?.caption ||
    "";
  if (!texto) return;

  const textoLimpio = cleanText(texto);
  const jid = m.key.remoteJid;
  console.log("📩 Mensaje de", jid, ":", textoLimpio);

  // Cargar perfil y estado persistido
  const profile = loadProfile(jid);
  
  // La primera palabra puede ser el comando
  const command = textoLimpio.split(/\s+/)[0];

  // Derivar a manejador de comandos si el mensaje es un comando
  const isCommand = await handleCommand(sock, jid, profile, command);

  if (!isCommand) {
    // Si no es un comando, procesar como conversación natural
    await handleConversation(sock, jid, profile, textoLimpio);
  }

  // Guardar el perfil actualizado (que ahora incluye el estado)
  saveProfile(jid, profile);
}
