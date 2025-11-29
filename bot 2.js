// bot_leads.js - Bot de WhatsApp para calificar leads inmobiliarios
import makeWASocket, { useMultiFileAuthState } from "@whiskeysockets/baileys";
import qrcode from "qrcode-terminal";
import axios from "axios";
import * as dotenv from "dotenv";
import path from "path";
import fse from "fs-extra";

dotenv.config();

// ---------- Config ----------
const APP_NAME = process.env.APP_NAME || "LeadAgent";
const AGENT_API_URL = process.env.AGENT_API_URL || "http://localhost:8000/api/lead/analyze";
const AGENT_API_TOKEN = process.env.AGENT_API_TOKEN || ""; // opcional Bearer
const SESSION_DIR = process.env.SESSION_DIR || "session";
const AGENT_CHANNEL = process.env.AGENT_CHANNEL || "whatsapp";
const PROFILES_DIR = process.env.PROFILES_DIR || "profiles";
const BACKEND_API_URL = process.env.BACKEND_API_URL || "http://localhost:8000";
const DEFAULT_AGENCY_ID = process.env.DEFAULT_AGENCY_ID || 1;

// Asegura carpeta de sesión
fse.ensureDirSync(path.resolve(SESSION_DIR));
// Asegura carpeta de perfiles
fse.ensureDirSync(path.resolve(PROFILES_DIR));

// ---------- Helpers ----------
const cleanText = (txt = "") => txt.replace(/[*#_`]+/g, "").trim();

async function callLeadAgent(message, jid) {
  const profile = loadProfile(jid);
  const contexto = profile
    ? `\n\nContexto comprador (persistido):\n${JSON.stringify(profile.data, null, 2)}`
    : "";

  const payload = {
    mensaje: message + contexto,
    canal: AGENT_CHANNEL,
    nombre: null,
    contacto: `whatsapp:${jid}`,
  };

  const headers = { "Content-Type": "application/json" };
  if (AGENT_API_TOKEN) headers.Authorization = `Bearer ${AGENT_API_TOKEN}`;

  const response = await axios.post(AGENT_API_URL, payload, { headers, timeout: 15000 });
  return response.data;
}

// ---------- Inicializa WhatsApp ----------
const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);
const sock = makeWASocket({ auth: state });

// Memoria de estado por usuario
const userState = new Map(); // { phase, stage, idx, data, token, user }

sock.ev.on("creds.update", saveCreds);

// QR + conexión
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
  }
});

console.log(`🤖 ${APP_NAME} escuchando mensajes de WhatsApp...`);

// Persistencia de perfiles en txt por usuario
function profilePath(jid) {
  return path.join(PROFILES_DIR, `${jid.replace(/[:@]/g, "_")}.txt`);
}

function loadProfile(jid) {
  const p = profilePath(jid);
  if (fse.existsSync(p)) {
    try {
      return JSON.parse(fse.readFileSync(p, "utf8"));
    } catch {
      return null;
    }
  }
  return null;
}

function saveProfile(jid, content) {
  const p = profilePath(jid);
  fse.writeFileSync(p, JSON.stringify(content, null, 2), "utf8");
}

function parseBudget(value) {
  if (!value) return null;
  const digits = String(value).replace(/[^\d]/g, "");
  return digits ? parseInt(digits, 10) : null;
}

const onboardingPrompt =
  "👋 ¡Hola! Soy tu asistente inmobiliario inteligente.\nPor favor elige una opción para continuar:\n\n" +
  "1️⃣ Iniciar sesión\n2️⃣ Registrarme\n\n(Responde solo con el número de la opción 😉).";

const questions = {
  demographics: [
    { key: "edad", prompt: "📅 ¿Cuál es tu edad?" },
    { key: "estado_civil", prompt: "💍 ¿Cuál es tu estado civil?" },
    { key: "hijos", prompt: "👨‍👩‍👧‍👦 ¿Tienes hijos? Si sí, ¿cuántos?" },
    { key: "mascotas", prompt: "🐶 ¿Tienes mascotas? ¿Cuáles?" },
    { key: "estrato", prompt: "🏙️ ¿En qué estrato socioeconómico te encuentras?" },
    { key: "ingresos", prompt: "💰 ¿Cuál es tu rango de ingresos mensuales aproximados?" },
    { key: "trabajo", prompt: "💼 ¿A qué te dedicas actualmente?" },
  ],
  property: [
    { key: "tipo_propiedad", prompt: "🏠 ¿Qué tipo de propiedad te interesa? (apartamento, casa, estudio, etc.)" },
    { key: "habitaciones", prompt: "🛏️ ¿Cuántas habitaciones te gustaría?" },
    { key: "parqueadero", prompt: "🚗 ¿Necesitas parqueadero? (sí/no)" },
    { key: "proposito", prompt: "🎯 ¿La quieres para vivir, invertir o para arriendo?" },
    { key: "presupuesto", prompt: "💵 ¿Cuál es tu presupuesto aproximado?" },
    { key: "compra_anterior", prompt: "📜 ¿Has comprado propiedad antes?" },
    { key: "ultima_compra", prompt: "📅 Si has comprado antes, ¿recuerdas más o menos en qué año fue tu última compra?" },
  ],
  behavior: [
    { key: "canal_contacto", prompt: "📲 ¿Por qué canal prefieres que te contactemos? (WhatsApp, llamada, correo, etc.)" },
    { key: "visitas", prompt: "🌐 ¿Sueles visitar frecuentemente páginas de propiedades o es tu primera vez buscando en serio?" },
    { key: "rapidez_respuesta", prompt: "⚡ Cuando te escribimos, ¿respondes rápido o te tomas tu tiempo?" },
    { key: "interaccion", prompt: "📝 ¿Te gusta pedir bastante información antes de decidir o prefieres ir directo a las visitas?" },
  ],
  marketing: [
    { key: "campania", prompt: "📣 ¿Llegaste a nosotros por alguna campaña o promoción específica? Si la recuerdas, cuéntame." },
    { key: "fuente", prompt: "🔎 ¿Dónde nos encontraste primero? (Instagram, Facebook, Google, recomendación, etc.)" },
    { key: "canal_inicial", prompt: "📡 ¿Por dónde nos contactaste inicialmente?" },
  ],
};

function initState(jid) {
  if (userState.has(jid)) return userState.get(jid);
  const state = { phase: "menu", stage: null, idx: 0, data: {}, token: null, user: null, currentKey: null };
  userState.set(jid, state);
  return state;
}

function getNextQuestion(state) {
  const stages = ["demographics", "property", "behavior", "marketing"];
  if (!state.stage) {
    state.stage = "demographics";
    state.idx = 0;
    return questions.demographics[0];
  }
  const list = questions[state.stage];
  if (state.idx < list.length) {
    return list[state.idx];
  }
  const nextStage = stages[stages.indexOf(state.stage) + 1];
  if (nextStage) {
    state.stage = nextStage;
    state.idx = 0;
    return questions[nextStage][0];
  }
  return null;
}

function summarizeData(data) {
  const tipo = data.tipo_propiedad || "propiedad";
  const presupuesto = data.presupuesto || "presupuesto no indicado";
  const proposito = data.proposito || "sin propósito definido";
  const habitaciones = data.habitaciones || "?";
  const parqueadero = data.parqueadero || "sin especificar";
  const demograf = `edad ${data.edad || "?"}, estado civil ${data.estado_civil || "?"}, ingresos ${data.ingresos || "?"}`;
  return { tipo, presupuesto, proposito, habitaciones, parqueadero, demograf };
}

function generateOffers(summary) {
  const offers = [
    {
      tipo: summary.tipo,
      ubicacion: "Zona céntrica",
      habitaciones: summary.habitaciones,
      parqueadero: summary.parqueadero,
      precio: summary.presupuesto,
      ideal: `En línea con tu propósito de ${summary.proposito}`,
    },
    {
      tipo: summary.tipo,
      ubicacion: "Sector residencial tranquilo",
      habitaciones: summary.habitaciones,
      parqueadero: summary.parqueadero,
      precio: summary.presupuesto,
      ideal: "Buena relación precio/calidad para tu perfil",
    },
  ];
  return offers
    .map(
      (o, i) =>
        `📍 Opción ${i + 1}\n- Tipo: ${o.tipo}\n- Ubicación: ${o.ubicacion}\n- Habitaciones: ${o.habitaciones}\n- Parqueadero: ${o.parqueadero}\n- Precio: ${o.precio}\n- Ideal para: ${o.ideal}`
    )
    .join("\n\n");
}

// API helpers hacia backend
async function apiRegister(name, email, phone, password = "changeme123") {
  const payload = {
    full_name: name,
    email,
    password,
    agency_id: DEFAULT_AGENCY_ID,
  };
  const resp = await axios.post(`${BACKEND_API_URL}/api/auth/register`, payload, {
    headers: { "Content-Type": "application/json" },
    timeout: 15000,
  });
  return resp.data;
}

async function apiLogin(email, password) {
  const params = new URLSearchParams();
  params.append("username", email);
  params.append("password", password);
  const resp = await axios.post(`${BACKEND_API_URL}/api/auth/login`, params, {
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    timeout: 15000,
  });
  return resp.data?.access_token;
}

async function apiCreateLead(token, data) {
  const payload = {
    full_name: data.nombre || "Cliente",
    email: data.email || undefined,
    phone: data.telefono || undefined,
    preferred_area: data.canal_contacto || null,
    budget: parseBudget(data.presupuesto),
    urgency: "medium",
    notes: `Datos: ${JSON.stringify(data)}`,
    agency_id: DEFAULT_AGENCY_ID,
  };
  const resp = await axios.post(`${BACKEND_API_URL}/api/leads`, payload, {
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    timeout: 15000,
  });
  return resp.data;
}

// ---------- Manejo de mensajes ----------
sock.ev.on("messages.upsert", async (mUp) => {
  const m = mUp.messages?.[0];
  if (!m) return;
  if (m.key?.fromMe) return;

  const texto =
    m.message?.conversation ||
    m.message?.extendedTextMessage?.text ||
    m.message?.imageMessage?.caption ||
    "";
  if (!texto) return;

  const textoLimpio = cleanText(texto);
  const jid = m.key.remoteJid;

  console.log("📩 Mensaje de", jid, ":", textoLimpio);

  const state = initState(jid);
  const existingProfile = loadProfile(jid);
  if (existingProfile && state.phase === "menu") {
    state.data = existingProfile.data || {};
    state.phase = "chat";
  }

if (!existingProfile && state.phase === "menu") {
  await sock.sendMessage(jid, { text: onboardingPrompt });
  state.phase = "menu_wait";
  return;
}

if (state.phase === "menu_wait") {
  if (textoLimpio === "1") {
    state.phase = "login_email";
    await sock.sendMessage(jid, { text: "✉️ Ingresa tu email:" });
    return;
  }
  if (textoLimpio === "2") {
    state.phase = "register_name";
    await sock.sendMessage(jid, { text: "🧑‍💻 ¿Cuál es tu nombre?" });
    return;
  }
  await sock.sendMessage(jid, { text: "😅 No he entendido tu opción. Responde solo con '1' para iniciar sesión o '2' para registrarte." });
  return;
}

if (state.phase === "login_email") {
  state.data.email = textoLimpio;
  state.phase = "login_password";
  await sock.sendMessage(jid, { text: "🔒 Ingresa tu contraseña:" });
  return;
}

if (state.phase === "login_password") {
    state.data.password = textoLimpio;
    try {
      const token = await apiLogin(state.data.email, state.data.password);
      state.token = token;
      state.phase = "demographics";
      state.stage = null;
      state.idx = 0;
      await sock.sendMessage(jid, {
        text: "✅ ¡Perfecto! Has iniciado sesión correctamente. Ahora voy a hacerte algunas preguntas para conocerte mejor y recomendarte las mejores propiedades para ti.",
      });
      const q = getNextQuestion(state);
      state.currentKey = q.key;
      await sock.sendMessage(jid, { text: "Primero te haré unas preguntas sobre ti para entender mejor tu contexto y estilo de vida 😊" });
      await sock.sendMessage(jid, { text: q.prompt });
      return;
    } catch (err) {
      console.error("Login failed:", err?.response?.data || err?.message || err);
      await sock.sendMessage(jid, { text: "❌ No pude iniciar sesión. Verifica tu email/contraseña e intenta de nuevo." });
      state.phase = "menu";
      state.data = {};
      return;
    }
}

if (state.phase === "register_name") {
  state.data.nombre = textoLimpio;
  state.phase = "register_email";
  await sock.sendMessage(jid, { text: "✉️ Ingresa tu email:" });
  return;
}

if (state.phase === "register_email") {
  state.data.email = textoLimpio;
  state.phase = "register_phone";
  await sock.sendMessage(jid, { text: "📞 ¿Cuál es tu teléfono?" });
  return;
}

if (state.phase === "register_phone") {
    state.data.telefono = textoLimpio;
    try {
      await apiRegister(state.data.nombre || "Cliente", state.data.email, state.data.telefono);
      const token = await apiLogin(state.data.email, state.data.telefono); // usar teléfono como password fallback
      state.token = token;
    } catch (err) {
      console.error("Registro/login failed:", err?.response?.data || err?.message || err);
      await sock.sendMessage(jid, { text: "❌ No pude registrar/iniciar sesión. Intenta nuevamente más tarde." });
      state.phase = "menu";
      state.data = {};
      return;
    }
    state.phase = "demographics";
    state.stage = null;
    state.idx = 0;
    await sock.sendMessage(jid, {
      text: "🎉 ¡Registro completado! Ahora voy a hacerte unas preguntas (muy rápidas) para entender qué tipo de propiedad buscas y poder recomendarte las mejores opciones.",
    });
    const q = getNextQuestion(state);
    state.currentKey = q.key;
    await sock.sendMessage(jid, { text: "Primero te haré unas preguntas sobre ti para entender mejor tu contexto y estilo de vida 😊" });
    await sock.sendMessage(jid, { text: q.prompt });
    return;
}

if (state.phase === "demographics" || state.phase === "property" || state.phase === "behavior" || state.phase === "marketing") {
    if (state.currentKey) {
      state.data[state.currentKey] = textoLimpio;
    }
    const nextQ = getNextQuestion(state);
    if (nextQ) {
      state.currentKey = nextQ.key;
      state.idx += 1;
      state.phase = state.stage;
      await sock.sendMessage(jid, { text: nextQ.prompt });
      return;
    }
    const summary = summarizeData(state.data);
    const offers = generateOffers(summary);
    saveProfile(jid, { data: state.data, completed: true });
    state.phase = "chat";
    // Intentar guardar en backend como lead
    if (state.token) {
      try {
        await apiCreateLead(state.token, state.data);
      } catch (err) {
        console.error("No se pudo crear lead en backend:", err?.response?.data || err?.message || err);
      }
    }
    await sock.sendMessage(jid, {
      text:
        `✨ Súper, ya tengo una buena idea de lo que necesitas.\n` +
        `Buscas ${summary.tipo} con presupuesto ${summary.presupuesto}, para ${summary.proposito}, con ${summary.habitaciones} habitaciones y ${summary.parqueadero}. Tu contexto: ${summary.demograf}.\n` +
        "⏳ Dame un momento, voy a buscar las mejores propiedades que encajen con tu perfil…\n\n" +
        `${offers}\n\n¿Te gustaría agendar una visita o prefieres que te envíe más detalles de alguna opción? 😊`,
    });
    return;
}

  // Comandos simples
  if (textoLimpio === "!help" || textoLimpio === "!ayuda") {
    await sock.sendMessage(jid, {
      text: `🤖 Soy el bot de leads inmobiliarios.\n` +
        `Envíame tu consulta y te doy una calificación (A/B/C) con presupuesto y zona.\n` +
        `Comandos:\n` +
        `!help - esta ayuda\n` +
        `!ping - probar disponibilidad\n`,
    });
    return;
  }

  if (textoLimpio === "!ping") {
    await sock.sendMessage(jid, { text: "🏓 Pong! Estoy en línea." });
    return;
  }

  // Flujo principal: si ya completó onboarding, usar agente
  try {
    const result = await callLeadAgent(textoLimpio, jid);
    const presupuestoTxt =
      result?.presupuesto === null || typeof result?.presupuesto === "undefined"
        ? "no especificado"
        : new Intl.NumberFormat("es-CO").format(result.presupuesto);
    const zonaTxt = result?.zona || "zona no indicada";
    const tipoTxt = result?.tipo_propiedad || "sin tipo definido";
    const urgenciaTxt = result?.urgencia || "media";
    const razonamientoTxt = result?.razonamiento || "Sin razonamiento";
    const respuesta =
      `🏠 Según lo que me dices, tu perfil es un lead tipo ${result?.lead_score || "C"}.\n` +
      `💰 Presupuesto: ${presupuestoTxt}\n` +
      `📍 Zona: ${zonaTxt}\n` +
      `🏢 Tipo de propiedad: ${tipoTxt}\n` +
      `⏱️ Urgencia: ${urgenciaTxt}\n` +
      `🧠 Razonamiento: ${razonamientoTxt}`;
    await sock.sendMessage(jid, { text: respuesta });
    console.log("✅ Respuesta enviada a", jid);
  } catch (err) {
    console.error("❌ Error al llamar al agente:", err?.message || err);
    const fallback =
      "Lo siento, no pude analizar tu mensaje ahora mismo. Intenta de nuevo en unos segundos.";
    await sock.sendMessage(jid, { text: fallback });
  }
});
