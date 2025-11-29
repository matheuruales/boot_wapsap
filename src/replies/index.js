// whatsapp-bot/src/replies/index.js
import { APP_NAME, MAX_RECS, MAX_PRICE_RATIO } from "../config.js";
import { pesos } from "../utils.js";
import { missingCount } from "../state/profile.js";

function propertySummary(p, idx) {
  const price = p.price ? `$${pesos(p.price)}` : "precio N/D";
  const loc = p.location || "sin zona";
  const tipo = p.property_type || "N/D";
  const hab = p.bedrooms != null ? `${p.bedrooms} hab` : "";
  const ban = p.bathrooms != null ? `${p.bathrooms} baños` : "";
  const park = p.parking ? "🚗" : "";
  const title = p.title || `Propiedad #${p.id || idx + 1}`;
  return `${idx + 1}. ${title}
   Zona: ${loc}
   Tipo: ${tipo} ${hab} ${ban} ${park}
   Precio: ${price}`;
}

export function propertyDetail(p) {
  const price = p.price ? `$${pesos(p.price)}` : "precio N/D";
  const loc = p.location || "sin zona";
  const tipo = p.property_type || "N/D";
  const hab = p.bedrooms != null ? `${p.bedrooms} hab` : "N/D";
  const ban = p.bathrooms != null ? `${p.bathrooms} baños` : "N/D";
  const park = p.parking ? "Sí" : "No";
  const photos = Array.isArray(p.photos) ? p.photos : [];
  let msg =
    `🏠 ${p.title || "Propiedad"}
` +
    `📍 Zona: ${loc}
` +
    `🏢 Tipo: ${tipo}
` +
    `🛏️ Habitaciones: ${hab}
` +
    `🛁 Baños: ${ban}
` +
    `🚗 Garaje: ${park}
` +
    `💰 Precio: ${price}
`;
  if (p.description) msg += `📝 Descripción: ${p.description}
`;
  if (photos.length) {
    msg += `📸 Fotos (${photos.length}):
`;
    photos.slice(0, 3).forEach((url, idx) => {
      msg += `   ${idx + 1}. ${url}
`;
    });
  }
  return msg;
}

export function friendlyReply(result, profile, missing) {
  const res = result && typeof result === "object" ? result : {};
  const data = profile?.data || {};

  const interesTxt = res?.is_interested
    ? "✅ Te veo con buena intención, voy a priorizar tus opciones."
    : "🟡 Parece que estás explorando, igual te ayudo a ver alternativas 😉";

  const mCount = missingCount(profile);

  // Resumen corto con solo lo que YA sabemos
  const partes = [];
  if (data.tipo_propiedad) partes.push(`🏠 Tipo: ${data.tipo_propiedad}`);
  if (data.zona) partes.push(`📍 Zona: ${data.zona}`);
  if (data.presupuesto) partes.push(`💰 Presupuesto: ${pesos(data.presupuesto)}`);
  if (data.urgencia) partes.push(`⏱️ Urgencia: ${data.urgencia}`);

  const resumenCorto = partes.length ? "Voy anotando estos datos:\n" + partes.join("\n") + "\n" : "";

  // Mientras FALTAN datos, hablamos cortico y seguimos preguntando 1 cosa
  if (missing) {
    let intro;
    if (mCount >= 3) {
      intro = `${interesTxt}\n\nGracias por la info 📝`;
    } else {
      intro = `Perfecto, ya casi tengo todo 🙌`;
    }

    return (
      `${intro}\n` +
      (resumenCorto ? resumenCorto + "\n" : "") +
      `Para afinar mejor, ${missing.prompt}
` +
      `Respóndeme solo ese dato y seguimos 😉`
    );
  }

  // Cuando YA tenemos todo lo importante, ahí sí damos resumen completo y CTA
  let recsText = "";
  if (res?.recommendations && res.recommendations.length > 0) {
    const budgetPref = data.presupuesto ?? res.presupuesto;
    const filtered = res.recommendations.filter((r) => {
      if (!budgetPref || !r.price) return true;
      const diff = Math.abs(Number(r.price) - Number(budgetPref)) / Math.max(Number(budgetPref), 1);
      return diff <= MAX_PRICE_RATIO - 1; // usa la misma idea de rango
    });
    const top = (filtered.length ? filtered : res.recommendations).slice(0, MAX_RECS);
    const bullets = top
      .map(
        (r) =>
          `• ${r.title || "Propiedad"} (${r.location || "sin zona"}) - ${`
` +
            r.price ? "$" + pesos(r.price) : "precio N/D"}`
      )
      .join("\n");
    recsText = `
🔎 Algunas opciones que encajan:
${bullets}

Si quieres, te mando más detalles.`;
  }

  const resumenFinal =
    `🏠 Lead ${res?.lead_score || data.lead_score || "C"}
` +
    `${interesTxt}

` +
    `💰 Presupuesto: ${pesos(data.presupuesto ?? res?.presupuesto)}
` +
    `📍 Zona: ${data.zona || res?.zona || "no indicada"}
` +
    `🏢 Tipo: ${data.tipo_propiedad || res?.tipo_propiedad || "sin tipo definido"}
` +
    `⏱️ Urgencia: ${data.urgencia || res?.urgencia || "media"}
` +
    `🧠 ${res?.razonamiento || "Sin razonamiento detallado"}
` +
    recsText;

  return (
    resumenFinal +
    `
Con esto ya puedo ayudarte muy bien. ¿Prefieres que:
` +
    `1️⃣ Te mande opciones por aquí
` +
    `2️⃣ Agendemos una llamada rápida para explicarte todo 📞?`
  );
}

export function buildWelcomeMessage() {
  return (
    `👋 ¡Hola! Soy el asistente inmobiliario de *${APP_NAME}*.

` +
    `Te ayudo a encontrar propiedades según tu presupuesto, zona y urgencia 🏡.

` +
    `Para empezar, cuéntame rápido:
` +
    `• ¿Buscas *arriendo* o *compra*?
` +
    `• ¿En qué ciudad o zona estás interesado?`
  );
}

export function getHelpMessage() {
    return (
        "🤖 Soy tu asistente inmobiliario.
" +
        "Hablando normal conmigo, voy guardando tu información (zona, presupuesto, urgencia) y califico el lead como A/B/C.
" +
        "Comandos: 
" +
        "• !help → ayuda
" +
        "• !ping → prueba rápida
" +
        "• !reset → borrar tu información y empezar de cero
" +
        "• !catalogo → ver propiedades recomendadas según tus datos
" +
        "• !mi → ver lo que llevo anotado de ti
" +
        "• !prop <número> → ver detalle de la opción n del catálogo
" +
        "• !nuevo → iniciar una nueva cotización"
    );
}

export function getMyDataMessage(data) {
    return (
      `📇 Esto es lo que llevo anotado:
` +
      `• Nombre: ${data.nombre || "N/D"}
` +
      `• Zona: ${data.zona || "N/D"}
` +
      `• Tipo: ${data.tipo_propiedad || "N/D"}
` +
      `• Presupuesto: ${data.presupuesto ? "$" + pesos(data.presupuesto) : "N/D"}
` +
      `• Urgencia: ${data.urgencia || "N/D"}
` +
      `• Score: ${data.lead_score || "N/D"}`
    );
}

export function getCatalogMessage(items) {
    const lines = items.slice(0, MAX_RECS).map((p, idx) => propertySummary(p, idx));
    return "Te comparto opciones:\n" + lines.join("\n\n") + "\n\nUsa !prop <número> para ver detalle.";
}

export function getCachedCatalogMessage(items) {
    const lines = items.slice(0, MAX_RECS).map((p, idx) => propertySummary(p, idx));
    return "Opciones guardadas:\n" + lines.join("\n\n") + "\n\nUsa !prop <número> para ver detalle.";
}
