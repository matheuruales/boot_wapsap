// whatsapp-bot/src/state/profile.js
import path from "path";
import fse from "fs-extra";
import { PROFILES_DIR } from "../config.js";

const profilePath = (jid) => path.join(PROFILES_DIR, `${jid.replace(/[:@]/g, "_")}.json`);

const defaultProfile = () => ({
  data: {}, // Información del lead (nombre, zona, etc.)
  state: {  // Estado de la conversación
    greeted: false,
    awaitingKey: null,
    lastQuestion: null,
  },
  catalog: { // Catálogo de propiedades cacheado
    items: [],
    timestamp: 0,
  },
});

export function loadProfile(jid) {
  const p = profilePath(jid);
  if (fse.existsSync(p)) {
    try {
      const parsed = JSON.parse(fse.readFileSync(p, "utf8"));
      // Asegurar que el perfil cargado tenga todas las propiedades del perfil por defecto
      return { ...defaultProfile(), ...parsed };
    } catch {
      return defaultProfile();
    }
  }
  return defaultProfile();
}

export function saveProfile(jid, content) {
  fse.writeFileSync(profilePath(jid), JSON.stringify(content, null, 2), "utf8");
}

export function resetProfile(jid) {
    const p = profilePath(jid);
    if (fse.existsSync(p)) {
        fse.unlinkSync(p);
    }
}

export const requiredFields = [
  { key: "nombre", prompt: "¿Cómo te llamas?" },
  { key: "zona", prompt: "¿En qué ciudad o zona buscas?" },
  { key: "tipo_propiedad", prompt: "¿Qué tipo de propiedad buscas? (apartamento, casa, local...)" },
  { key: "presupuesto", prompt: "¿Qué presupuesto aproximado tienes?" },
  { key: "urgencia", prompt: "¿Para cuándo te gustaría cerrar o mudarte?" },
];

export function nextMissing(profile) {
  if (!profile || !profile.data) return requiredFields[0];
  for (const f of requiredFields) {
    if (!profile.data[f.key]) return f;
  }
  return null;
}

export function missingCount(profile) {
  if (!profile || !profile.data) return requiredFields.length;
  let c = 0;
  for (const f of requiredFields) {
    if (!profile.data[f.key]) c++;
  }
  return c;
}

export function mergeProfileData(profile, result) {
  if (!profile || !profile.data || !result || typeof result !== "object") return;
  const map = {
    presupuesto: "presupuesto",
    zona: "zona",
    tipo_propiedad: "tipo_propiedad",
    urgencia: "urgencia",
    intencion_real: "intencion_real",
    lead_score: "lead_score",
  };
  Object.entries(map).forEach(([src, dest]) => {
    if (result[src] && !profile.data[dest]) {
        profile.data[dest] = result[src];
    }
  });
}
