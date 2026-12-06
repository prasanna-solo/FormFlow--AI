# FormFlow AI

FormFlow AI is a mobile-first, voice-first AI assistant that helps students and regional-language speakers fill out physical and digital forms (government exams, scholarships, welfare schemes, banking KYC, and college admissions) accurately without leaving the page. It eliminates confusing bureaucratic jargon and tab-switching by combining camera form scanning, tap-to-pin spoken guidance, and a compact floating voice bubble.

## Built With
- **Google AI Studio & Gemini API (`@google/genai`)** — Multimodal form vision, coordinate-level field analysis, Q&A chat, and Gemini Live real-time voice over WebSockets
- **React 19, TypeScript & Vite** — Mobile-first interactive UI
- **Tailwind CSS & Lucide Icons** — Responsive styling and crisp UI iconography
- **Node.js, Express & `ws`** — Backend API routes and real-time WebSocket audio bridge
- **Web Speech API & Web Audio API** — Spoken guidance in Hindi (`hi-IN`), Marathi (`mr-IN`), Tamil (`ta-IN`), and Simple English (`en-IN`) with automatic English fallback and chime feedback
- **Capacitor & Android `SYSTEM_ALERT_WINDOW` Service (Kotlin)** — Native Android packaging and USB cable launch support

## How It Works
1. **Scan or Launch:** The user captures a form photo, uploads an image/PDF, opens Demo Scan, or taps the compact bottom-right floating voice bubble in Outside-the-App mode.
2. **Gemini Processes It:** The backend sends the uploaded form, tapped coordinate pin, follow-up question, or live microphone audio to Gemini to identify the field, resolve problems, and generate a short spoken answer plus copyable text in the chosen language.
3. **Voice-First Guidance:** The app keeps the form screen clutter-free by speaking short instructions aloud immediately, while storing full written explanations, **Listen** replay buttons, and a **One-Tap Copy** bar inside the Live Chat drawer.

## Setup
1. Clone this repository.
2. Add your `GEMINI_API_KEY` to your `.env` environment file (see `.env.example`):
   ```env
   GEMINI_API_KEY="your_gemini_api_key"
