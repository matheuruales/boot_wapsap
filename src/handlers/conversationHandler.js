// whatsapp-bot/src/handlers/conversationHandler.js
import { callLeadAgent } from "../services/api.js";
import { nextMissing, mergeProfileData } from "../state/profile.js";
import { friendlyReply, buildWelcomeMessage } from "../replies/index.js";
import { isSimpleGreeting } from "../utils.js";

export async function handleConversation(sock, jid, profile, message) {
  // --- Bienvenida (solo una vez por usuario) ---
  if (!profile.state.greeted) {
    profile.state.greeted = true;

    const welcome = buildWelcomeMessage();

    // Si solo dijo "hola"/"buenas", primero damos la bienvenida y esperamos su siguiente mensaje
    if (isSimpleGreeting(message)) {
      await sock.sendMessage(jid, { text: welcome });
      return;
    } else {
      // Si ya viene con info, mandamos bienvenida rápida y seguimos con el flujo normal
      await sock.sendMessage(jid, { text: welcome });
    }
  }

  // Si está respondiendo a una pregunta pendiente, guarda el dato directamente en el perfil
  if (profile.state.awaitingKey) {
    profile.data[profile.state.awaitingKey] = message;
    profile.state.awaitingKey = null;
  }

  // Llamar al agente con el mensaje libre (natural)
  try {
    const result = await callLeadAgent(message, jid, profile);
    mergeProfileData(profile, result);

    const missing = nextMissing(profile);
    if (missing) {
      profile.state.awaitingKey = missing.key;
      profile.state.lastQuestion = missing.prompt;
    } else {
      profile.state.awaitingKey = null;
      profile.state.lastQuestion = null;
    }

    const reply = friendlyReply(result, profile, missing);
    await sock.sendMessage(jid, { text: reply });
    console.log("✅ Respuesta enviada a", jid, "-> score", result?.lead_score || profile.data.lead_score);
  } catch (err) {
    console.error("❌ Error al llamar al agente:", err?.response?.data || err?.message || err);
    await sock.sendMessage(jid, {
      text: "Lo siento, no pude analizar tu mensaje ahora mismo. Intenta de nuevo en unos segundos 🙏.",
    });
  }
}
