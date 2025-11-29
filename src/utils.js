// whatsapp-bot/src/utils.js
export const cleanText = (txt = "") => txt.replace(/[*#_`]+/g, "").trim();

export const pesos = (v) =>
  v === null || typeof v === "undefined" ? "no especificado" : new Intl.NumberFormat("es-CO").format(v);

export function isSimpleGreeting(text) {
  const t = text
    .toLowerCase()
    .replace(/[¡!¿?.,]/g, "")
    .trim();
  const greetings = ["hola", "buenas", "buenos dias", "buenas tardes", "buenas noches", "hey", "ola"];
  return greetings.includes(t);
}
