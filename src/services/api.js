// whatsapp-bot/src/services/api.js
import axios from "axios";
import { AGENT_API_URL, AGENT_API_TOKEN, PROPERTIES_API_URL, AGENT_CHANNEL, DEFAULT_AGENCY_ID, MIN_PRICE_RATIO, MAX_PRICE_RATIO } from "../config.js";

export async function callLeadAgent(message, jid, profile) {
  if (!profile || typeof profile !== "object") profile = { data: {} };
  if (!profile.data) profile.data = {};
  const payload = {
    mensaje: message,
    canal: AGENT_CHANNEL,
    contacto: `whatsapp:${jid}`,
    nombre: profile?.data?.nombre || null,
    agency_id: DEFAULT_AGENCY_ID,
  };
  const headers = { "Content-Type": "application/json" };
  if (AGENT_API_TOKEN) headers.Authorization = `Bearer ${AGENT_API_TOKEN}`;
  const response = await axios.post(AGENT_API_URL, payload, { headers, timeout: 20000 });
  return response.data;
}

export async function fetchProperties(profile) {
  const params = {};
  if (profile?.data?.zona) params.location = profile.data.zona;
  if (profile?.data?.tipo_propiedad) params.property_type = profile.data.tipo_propiedad;
  if (profile?.data?.presupuesto) {
    params.min_price = Number(profile.data.presupuesto) * MIN_PRICE_RATIO;
    params.max_price = Number(profile.data.presupuesto) * MAX_PRICE_RATIO;
  }
  const headers = {};
  if (AGENT_API_TOKEN) headers.Authorization = `Bearer ${AGENT_API_TOKEN}`;
  const res = await axios.get(PROPERTIES_API_URL, { params, headers, timeout: 15000 });
  return Array.isArray(res.data) ? res.data : [];
}
