# Fayyaa Care — AI Symptom Triage & Care Navigator

![Fayyaa Care](https://img.shields.io/badge/Status-Active-brightgreen)
![Next.js](https://img.shields.io/badge/Next.js-16.2-black)
![Gemini AI](https://img.shields.io/badge/Google_Gemini-3.1_Pro-blue)

Fayyaa Care is a multilingual, AI-powered symptom triage and care navigation tool designed to improve healthcare access in underserved communities. By leveraging advanced Large Language Models (LLMs) and Speech-to-Text capabilities, Fayyaa Care helps patients understand the urgency of their symptoms in their native language—bridging the gap between digital healthcare and communities facing language barriers or low digital literacy.

## 🌍 The Problem
Millions of people worldwide struggle to determine whether a symptom requires urgent medical care, a routine doctor visit, or simple home rest. This issue is amplified in underserved and rural communities due to:
- **Language Barriers:** Existing digital health tools are predominantly English-only, making them inaccessible to speakers of languages like Amharic or Afaan Oromo.
- **Low Digital Literacy:** Complex navigation menus and medical jargon confuse users.
- **Healthcare Strain:** Misinterpreting symptoms leads to overcrowded emergency rooms or dangerously ignored serious conditions.

## 💡 The Solution
Fayyaa Care provides a simple, conversational interface where patients can speak or type their symptoms naturally. The AI agent acts as a virtual navigator that:
1. **Listens:** Accepts natural language input via voice or text.
2. **Questions:** Asks intelligent follow-up questions to gauge severity and duration.
3. **Reasons:** Classifies the urgency into a clear, color-coded tier (🟢 Self-care, 🟡 See a doctor, 🔴 Emergency).
4. **Explains:** Provides plain-language reasoning for its decision and recommends next steps.
5. **Remembers:** Maintains a longitudinal patient history to track recurring patterns across visits.

## ✨ Key Features
- **Multilingual Support:** Full conversational support for **English**, **Amharic (አማርኛ)**, and **Afaan Oromo (Oromoo)**.
- **Voice-First Interaction:** Integrated Web Speech API and Google Cloud STT/TTS allows users to speak their symptoms rather than typing.
- **Adapter Architecture:** The core triage engine reasons entirely in English for maximum accuracy, while adapter layers seamlessly translate incoming and outgoing messages in real-time.
- **Longitudinal Memory:** Patient history is saved locally (or via Google Cloud Firestore) so the AI remembers past visits, ensuring continuity of care.
- **Safety First:** Built-in guardrails force the AI to default to a higher, safer urgency tier when uncertain, accompanied by persistent medical disclaimers.

## 🛠️ Technical Stack
- **Frontend & API:** Next.js (App Router), React, CSS Modules (Glassmorphism design)
- **AI Engine:** Google Gemini SDK (`@google/genai`) for multi-turn reasoning and translation
- **Database:** Google Cloud Firestore (with local JSON fallback for offline development)
- **Speech Services:** Google Cloud Speech-to-Text & Text-to-Speech (with browser native fallbacks)
- **Deployment:** Docker, Google Cloud Run ready

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- A Google Gemini API Key

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/YourUsername/fayyaa-health.git
   cd fayyaa-health
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure Environment Variables:**
   Create a `.env.local` file in the root directory and add your Gemini API key:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```

4. **Run the Development Server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

## 🛑 Disclaimer
*Fayyaa Care is a triage and navigation tool, not a diagnostic service. It is designed to assist users in deciding when and where to seek care. In case of a medical emergency, users should always contact local emergency services immediately.*
