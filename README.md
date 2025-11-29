# Bot de WhatsApp para calificar leads inmobiliarios

Bot conversacional: habla como persona, captura datos poco a poco y llama al agente FastAPI (`/api/agent/analyze`). Guarda un perfil local por número para mantener contexto.

## Configuración
1) Copia `.env.example` a `.env` y ajusta:
   - `AGENT_API_URL`: URL del agente (ej: http://localhost:8000/api/agent/analyze).
   - `AGENT_API_TOKEN`: Bearer si tu agente lo exige (opcional).
   - `SESSION_DIR`: carpeta donde se guarda la sesión de WhatsApp.
   - `PROFILES_DIR`: carpeta para perfiles locales (contexto por usuario).
   - `DEFAULT_AGENCY_ID`: si quieres enviar agency_id al agente.
2) Instala dependencias:
```bash
cd whatsapp-bot
npm install
```

## Ejecución
```bash
npm start
```
Escanea el QR que aparece en la consola para iniciar sesión.

## Uso
- Envía lo que buscas; el bot responde con score A/B/C, presupuesto, zona, urgencia y razonamiento, y te hace preguntas faltantes (nombre, zona, tipo, presupuesto, urgencia) para completar tu perfil.
- Comandos: `!help`, `!ping`, `!reset` (borra perfil local).
# boot_wapsap
