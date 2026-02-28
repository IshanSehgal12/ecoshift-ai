"""
Grid Carbon Intensity & Smart Chat — FastAPI Backend

Routes AI inference through Local Ollama or Cloud Gemini based on the
current grid carbon intensity:
  • carbon_intensity > 400  → Local Ollama  (lower carbon footprint)
  • carbon_intensity ≤ 400  → Cloud Gemini  (grid is clean enough)
"""

import os
import logging
from typing import Optional

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

load_dotenv()  # reads .env in the backend directory

logger = logging.getLogger("smart_chat")

app = FastAPI(title="AMD Hackathon API", version="0.1.0")

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
ELECTRICITYMAPS_BASE_URL = "https://api.electricitymap.org/v3"
ELECTRICITYMAPS_API_KEY = os.getenv("ELECTRICITYMAPS_API_KEY", "")

OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")

CARBON_THRESHOLD = 400  # gCO₂eq/kWh


# ---------------------------------------------------------------------------
# Pydantic schemas
# ---------------------------------------------------------------------------
class SmartChatRequest(BaseModel):
    user_prompt: str = Field(..., min_length=1, description="The user's message / question.")
    carbon_intensity: int = Field(..., ge=0, description="Current grid carbon intensity in gCO₂eq/kWh.")


class SmartChatResponse(BaseModel):
    answer: str
    used_model: str  # "Local-Ollama" | "Cloud-Gemini"
    carbon_intensity: int
    routing_reason: str


# ---------------------------------------------------------------------------
# CORS — allow the Vite dev server (and any localhost origin) through
# ---------------------------------------------------------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Helpers — Electricity Maps
# ---------------------------------------------------------------------------
async def _emaps_get(path: str, params: Optional[dict] = None) -> dict:
    """Make an authenticated GET request to the Electricity Maps API."""
    if not ELECTRICITYMAPS_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="ELECTRICITYMAPS_API_KEY is not configured. "
            "Add it to backend/.env",
        )
    headers = {"auth-token": ELECTRICITYMAPS_API_KEY}
    async with httpx.AsyncClient(timeout=10) as client:
        resp = await client.get(
            f"{ELECTRICITYMAPS_BASE_URL}{path}",
            headers=headers,
            params=params,
        )
    if resp.status_code != 200:
        raise HTTPException(
            status_code=resp.status_code,
            detail=f"Electricity Maps API error: {resp.text}",
        )
    return resp.json()


# ---------------------------------------------------------------------------
# Helpers — Local Ollama
# ---------------------------------------------------------------------------
async def _query_ollama(prompt: str) -> str:
    """
    Send a prompt to a locally-running Ollama instance.

    Raises HTTPException with a clear message when Ollama is unreachable so
    the caller can decide whether to fall back or surface the error.
    """
    try:
        async with httpx.AsyncClient(timeout=120) as client:
            resp = await client.post(
                f"{OLLAMA_BASE_URL}/api/generate",
                json={
                    "model": OLLAMA_MODEL,
                    "prompt": prompt,
                    "stream": False,
                },
            )
    except httpx.ConnectError:
        raise HTTPException(
            status_code=503,
            detail=(
                f"Ollama is not running at {OLLAMA_BASE_URL}. "
                "Start it with `ollama serve` and make sure the "
                f"'{OLLAMA_MODEL}' model is pulled (`ollama pull {OLLAMA_MODEL}`)."
            ),
        )
    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="Ollama request timed out (120 s). The model may still be loading.",
        )

    if resp.status_code != 200:
        raise HTTPException(
            status_code=resp.status_code,
            detail=f"Ollama error: {resp.text}",
        )

    data = resp.json()
    return data.get("response", "").strip()


# ---------------------------------------------------------------------------
# Helpers — Google Gemini
# ---------------------------------------------------------------------------
async def _query_gemini(prompt: str) -> str:
    """
    Send a prompt to the Google Gemini REST API.
    Expects GEMINI_API_KEY to be set in the environment / .env file.
    """
    # Re-read from env so .env edits take effect without full restart
    load_dotenv(override=True)
    api_key = os.getenv("GEMINI_API_KEY", "")
    model = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")

    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY is not configured. Add it to backend/.env",
        )

    gemini_url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"{model}:generateContent"
    )

    try:
        async with httpx.AsyncClient(timeout=60) as client:
            resp = await client.post(
                gemini_url,
                params={"key": api_key},
                json={
                    "contents": [
                        {
                            "parts": [{"text": prompt}]
                        }
                    ]
                },
            )
    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="Gemini API request timed out.",
        )

    if resp.status_code != 200:
        raise HTTPException(
            status_code=resp.status_code,
            detail=f"Gemini API error ({resp.status_code}): {resp.text}",
        )

    data = resp.json()
    # Navigate the Gemini response structure:
    # { "candidates": [ { "content": { "parts": [ { "text": "..." } ] } } ] }
    try:
        return data["candidates"][0]["content"]["parts"][0]["text"].strip()
    except (KeyError, IndexError, TypeError):
        raise HTTPException(
            status_code=502,
            detail=f"Unexpected Gemini response structure: {data}",
        )


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@app.get("/api/health")
async def health_check():
    """Simple liveness probe."""
    return {"status": "ok"}


@app.get("/api/carbon-intensity")
async def carbon_intensity(
    zone: str = Query(
        default="IN-WE",
        description="Electricity Maps zone key, e.g. 'IN-WE' (Western India), "
        "'US-CAL-CISO' (California), 'DE' (Germany). "
        "See /api/zones for the full list.",
    ),
):
    """
    Return the **latest** carbon intensity for the given zone from
    the Electricity Maps API.

    Example response from Electricity Maps:
    {
      "zone": "IN-WE",
      "carbonIntensity": 632,
      "datetime": "2024-03-15T12:00:00.000Z",
      "updatedAt": "2024-03-15T12:45:00.000Z",
      "emissionFactorType": "lifecycle",
      "isEstimated": true,
      "estimationMethod": "MODE_BREAKDOWN"
    }
    """
    data = await _emaps_get("/carbon-intensity/latest", params={"zone": zone})
    return {
        "zone": data.get("zone", zone),
        "carbonIntensity": data.get("carbonIntensity"),
        "unit": "gCO₂eq/kWh",
        "datetime": data.get("datetime"),
        "updatedAt": data.get("updatedAt"),
        "isEstimated": data.get("isEstimated"),
        "estimationMethod": data.get("estimationMethod"),
        "emissionFactorType": data.get("emissionFactorType"),
    }


@app.get("/api/zones")
async def list_zones():
    """Return the full list of available Electricity Maps zone keys."""
    async with httpx.AsyncClient(timeout=10) as client:
        resp = await client.get(f"{ELECTRICITYMAPS_BASE_URL}/zones")
    return resp.json()


# ---------------------------------------------------------------------------
# Smart Chat — carbon-aware AI routing
# ---------------------------------------------------------------------------
@app.post("/api/smart_chat", response_model=SmartChatResponse)
async def smart_chat(req: SmartChatRequest):
    """
    Carbon-aware AI chat endpoint.

    Routing logic:
      • carbon_intensity **> 400** → run inference locally via **Ollama**
        (keeps compute on-prem when the grid is dirty)
      • carbon_intensity **≤ 400** → call **Google Gemini** in the cloud
        (grid is clean enough to justify cloud compute)

    Returns the model's answer plus metadata about which provider was used.
    """
    logger.info(
        "smart_chat called — carbon_intensity=%d, threshold=%d",
        req.carbon_intensity,
        CARBON_THRESHOLD,
    )

    if req.carbon_intensity > CARBON_THRESHOLD:
        # ── High carbon → use local Ollama to avoid cloud emissions ──
        answer = await _query_ollama(req.user_prompt)
        return SmartChatResponse(
            answer=answer,
            used_model="Local-Ollama",
            carbon_intensity=req.carbon_intensity,
            routing_reason=(
                f"Carbon intensity ({req.carbon_intensity} gCO₂eq/kWh) "
                f"exceeds threshold ({CARBON_THRESHOLD}). "
                "Routed to local Ollama to minimize carbon footprint."
            ),
        )
    else:
        # ── Low carbon → grid is clean, cloud inference is acceptable ──
        answer = await _query_gemini(req.user_prompt)
        return SmartChatResponse(
            answer=answer,
            used_model="Cloud-Gemini",
            carbon_intensity=req.carbon_intensity,
            routing_reason=(
                f"Carbon intensity ({req.carbon_intensity} gCO₂eq/kWh) "
                f"is at or below threshold ({CARBON_THRESHOLD}). "
                "Routed to Cloud Gemini."
            ),
        )


@app.post("/api/chat")
async def chat_placeholder(payload: dict):
    """Placeholder — echoes the user message back."""
    user_message = payload.get("message", "")
    return {
        "reply": f"🤖 Echo: {user_message}",
    }

