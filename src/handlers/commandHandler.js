// whatsapp-bot/src/handlers/commandHandler.js
import { fetchProperties } from "../services/api.js";
import { resetProfile } from "../state/profile.js";
import { getHelpMessage, getMyDataMessage, getCatalogMessage, getCachedCatalogMessage, propertyDetail } from "../replies/index.js";
import { MAX_RECS, MAX_CACHE_MINUTES } from "../config.js";

async function handleHelp(sock, jid) {
  await sock.sendMessage(jid, { text: getHelpMessage() });
}

async function handlePing(sock, jid) {
  await sock.sendMessage(jid, { text: "🏓 Pong! Estoy aquí." });
}

async function handleReset(sock, jid, profile) {
  resetProfile(jid);
  profile = null; // Clear in-memory representation
  await sock.sendMessage(jid, {
    text: "🔄 He borrado tu perfil.\nEmpecemos de nuevo: cuéntame qué buscas (arriendo/compra, zona, tipo de propiedad).",
  });
}

async function handleNew(sock, jid, profile) {
  resetProfile(jid);
  profile = null; // Clear in-memory representation
  await sock.sendMessage(jid, {
    text: "🆕 Empezamos una nueva cotización.\nCuéntame de nuevo: ciudad/zona, tipo de propiedad y tu presupuesto aproximado.",
  });
}

async function handleMyData(sock, jid, profile) {
  const data = profile?.data || {};
  await sock.sendMessage(jid, { text: getMyDataMessage(data) });
}

async function handleCatalog(sock, jid, profile) {
  try {
    const cached = profile.catalog;
    const now = Date.now();
    if (cached && cached.items.length > 0 && (now - cached.timestamp < MAX_CACHE_MINUTES * 60 * 1000)) {
      await sock.sendMessage(jid, { text: getCachedCatalogMessage(cached.items) });
      return;
    }

    const props = await fetchProperties(profile);
    if (!props.length) {
      await sock.sendMessage(jid, { text: "No encontré propiedades con tus filtros. Cuéntame tu zona y presupuesto." });
      return;
    }

    profile.catalog = { items: props, timestamp: Date.now() };
    await sock.sendMessage(jid, { text: getCatalogMessage(props) });
  } catch (err) {
    console.error("❌ Error al traer catálogo:", err?.response?.data || err?.message || err);
    await sock.sendMessage(jid, { text: "No pude traer el catálogo ahora. Intenta más tarde 🙏." });
  }
}

async function handlePropDetail(sock, jid, profile, command) {
    const parts = command.split(/\s+/);
    const idx = Number(parts[1] || "");
    const cached = profile.catalog;

    if (!cached || !cached.items || !cached.items.length) {
        await sock.sendMessage(jid, { text: "Primero usa !catalogo para ver opciones." });
        return;
    }
    if (Number.isNaN(idx) || idx < 1 || idx > cached.items.length) {
        await sock.sendMessage(jid, { text: `Número inválido. Usa un valor entre 1 y ${Math.min(cached.items.length, MAX_RECS)}.` });
        return;
    }
    const prop = cached.items[idx - 1];
    await sock.sendMessage(jid, { text: propertyDetail(prop) });

    if (Array.isArray(prop.photos) && prop.photos.length) {
        try {
            await sock.sendMessage(jid, { image: { url: prop.photos[0] }, caption: prop.title || "Propiedad" });
        } catch (err) {
            console.error("No pude enviar la imagen de la propiedad", err?.message);
        }
    }
}


const commands = {
  "!help": handleHelp,
  "!ping": handlePing,
  "!reset": handleReset,
  "!nuevo": handleNew,
  "!cotizar": handleNew,
  "!mi": handleMyData,
  "!catalogo": handleCatalog,
};

export async function handleCommand(sock, jid, profile, command) {
    const commandAction = commands[command];
    if (commandAction) {
        await commandAction(sock, jid, profile);
        return true;
    }
    if(command.startsWith("!prop")) {
        await handlePropDetail(sock, jid, profile, command);
        return true;
    }
    return false;
}
