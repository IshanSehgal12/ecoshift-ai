<div align="center">

# ⚡ EcoShift AI

### Carbon-Aware AI Inference Routing — Powered by AMD SmartShift Philosophy

[![Python](https://img.shields.io/badge/Python-3.10+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

*Dynamically routes AI queries between local and cloud inference based on real-time grid carbon intensity — reducing the carbon footprint of every conversation.*

</div>

---

## 🌍 The Problem

AI inference consumes significant energy. Running a large language model in the cloud when the electrical grid is powered by fossil fuels amplifies the carbon cost of every query. But when the grid is clean (solar, wind, hydro), cloud compute is far less harmful.

**What if your AI assistant was smart enough to know the difference?**

## 💡 Our Solution

**EcoShift AI** draws inspiration from [AMD SmartShift Technology](https://www.amd.com/en/technologies/smartshift) — which dynamically shifts power between CPU and GPU based on workload — and applies the same philosophy to **AI inference routing**.

| Grid State | Carbon Intensity | Routing Decision | Why |
|:---:|:---:|:---:|:---|
| 🟢 Clean Grid | ≤ 400 gCO₂/kWh | ☁️ **Cloud (Gemini)** | Grid is green — cloud compute is acceptable |
| 🔴 Dirty Grid | > 400 gCO₂/kWh | 🏠 **Local (Ollama)** | Grid is dirty — keep compute on-device to avoid emissions |

This creates a **carbon-aware AI assistant** that automatically minimizes its environmental impact without any user intervention.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    A["🧑 User"] --> B["⚛️ React Frontend"]
    B --> C["⚡ FastAPI Backend"]
    C --> D{"🌍 Carbon\nIntensity?"}
    C --> E["📡 Electricity Maps API"]
    E --> D
    D -- "≤ 400 gCO₂/kWh" --> F["☁️ Google Gemini\n(Cloud)"]
    D -- "> 400 gCO₂/kWh" --> G["🏠 Ollama\n(Local)"]
    F --> H["💬 Response"]
    G --> H
    H --> B
```

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
|:---|:---|:---|
| **Frontend** | React 18 + Vite | Responsive dashboard with real-time carbon data + chat interface |
| **Backend** | Python + FastAPI | API server with carbon-aware routing logic |
| **Cloud AI** | Google Gemini API | High-quality inference when the grid is clean |
| **Local AI** | Ollama (LLaMA 3) | On-device inference when the grid is dirty |
| **Carbon Data** | Electricity Maps API | Real-time grid carbon intensity by region |
| **Charts** | Recharts | Analytics and usage data visualization |

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** ≥ 18 & **npm**
- **Python** ≥ 3.10
- **Ollama** ([install guide](https://ollama.ai)) — for local inference
- API keys for [Electricity Maps](https://api-portal.electricitymaps.com/) and [Google Gemini](https://aistudio.google.com/apikey)

### 1. Clone the Repository

```bash
git clone https://github.com/IshanSehgal12/ecoshift-ai.git
cd ecoshift-ai
```

### 2. Backend Setup

```bash
# Navigate to backend
cd backend

# Create a virtual environment (recommended)
python -m venv venv
source venv/bin/activate   # macOS/Linux
# venv\Scripts\activate    # Windows

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env
# Edit .env and add your API keys

# Start the server
uvicorn main:app --reload --port 8000
```

### 3. Frontend Setup

```bash
# Navigate to frontend (from project root)
cd frontend

# Install dependencies
npm install

# Start the dev server
npm run dev
```

The app will be available at **http://localhost:5173** 🎉

### 4. Pull a Local Model (for Ollama)

```bash
ollama pull llama3
ollama serve
```

---

## 📡 API Endpoints

| Method | Endpoint | Description |
|:---:|:---|:---|
| `GET` | `/api/health` | Liveness check |
| `GET` | `/api/carbon-intensity?zone=IN-WE` | Get real-time carbon intensity for a grid zone |
| `GET` | `/api/zones` | List all available Electricity Maps zones |
| `POST` | `/api/smart_chat` | Carbon-aware chat — auto-routes to local or cloud AI |

---

## ⚙️ Environment Variables

See [`backend/.env.example`](backend/.env.example) for the full reference:

| Variable | Required | Description |
|:---|:---:|:---|
| `ELECTRICITYMAPS_API_KEY` | ✅ | API key from Electricity Maps |
| `GEMINI_API_KEY` | ✅ | Google Gemini API key |
| `GEMINI_MODEL` | ❌ | Gemini model name (default: `gemini-2.0-flash`) |
| `OLLAMA_BASE_URL` | ❌ | Ollama server URL (default: `http://localhost:11434`) |
| `OLLAMA_MODEL` | ❌ | Ollama model to use (default: `llama3`) |

---

## 📂 Project Structure

```
ecoshift-ai/
├── backend/
│   ├── main.py              # FastAPI server with carbon-aware routing
│   ├── requirements.txt     # Python dependencies
│   ├── .env.example         # Environment variable template
│   └── .env                 # Your local secrets (git-ignored)
├── frontend/
│   ├── src/
│   │   ├── App.jsx          # Main application — dashboard + chat
│   │   ├── App.css          # Application styles
│   │   ├── Analytics.jsx    # Analytics tab with charts
│   │   ├── Analytics.css    # Analytics styles
│   │   ├── index.css        # Global styles
│   │   └── main.jsx         # React entry point
│   ├── index.html           # HTML entry
│   ├── package.json         # Node dependencies
│   └── vite.config.js       # Vite configuration
├── .gitignore
├── LICENSE
└── README.md
```

---

## 🙏 Acknowledgements

- [AMD SmartShift Technology](https://www.amd.com/en/technologies/smartshift) — the inspiration behind our dynamic routing approach
- [Electricity Maps](https://www.electricitymaps.com/) — real-time carbon intensity data
- [Google Gemini](https://deepmind.google/technologies/gemini/) — cloud AI inference
- [Ollama](https://ollama.ai/) — local AI inference

---

<div align="center">

**Built with 💚 for a greener AI future**

</div>
