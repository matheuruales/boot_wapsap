// whatsapp-bot/src/config.js
import * as dotenv from "dotenv";

dotenv.config();

export const APP_NAME = process.env.APP_NAME || "LeadAgent";
export const AGENT_API_URL = process.env.AGENT_API_URL || "http://localhost:8000/api/agent/analyze";
export const AGENT_API_TOKEN = process.env.AGENT_API_TOKEN || ""; // opcional Bearer para proteger APIs
export const PROPERTIES_API_URL = process.env.PROPERTIES_API_URL || "http://localhost:8000/api/properties";
export const SESSION_DIR = process.env.SESSION_DIR || "session";
export const AGENT_CHANNEL = process.env.AGENT_CHANNEL || "whatsapp";
export const PROFILES_DIR = process.env.PROFILES_DIR || "profiles";
export const DEFAULT_AGENCY_ID = process.env.DEFAULT_AGENCY_ID ? Number(process.env.DEFAULT_AGENCY_ID) : undefined;
export const MAX_RECS = Number(process.env.MAX_RECS || 5);
export const MAX_CACHE_MINUTES = Number(process.env.MAX_CACHE_MINUTES || 10);
export const MIN_PRICE_RATIO = Number(process.env.MIN_PRICE_RATIO || 0.5);
export const MAX_PRICE_RATIO = Number(process.env.MAX_PRICE_RATIO || 1.5);
