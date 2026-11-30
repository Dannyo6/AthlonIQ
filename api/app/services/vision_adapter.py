"""AthlonIQ Phase 3 — Vision AI Adapter for Meal Analysis.

Integrates with Google GenAI SDK (gemini-3.8-flash with automatic transient
fallback across supported Gemini Flash multimodal models) to perform image
analysis on meal photos, extracting candidate food items with portion
estimations and confidence ratings.

Returns a VisionAnalysisRaw dataclass carrying both the parsed candidates
and auditable provider/mode metadata.
"""

from __future__ import annotations

import json
import logging
import math
import re
import time
from dataclasses import dataclass
from typing import Any, Dict, List, Optional

import httpx
from fastapi import HTTPException, status
from google import genai
from google.genai import errors as genai_errors
from google.genai import types

from app.core.config import settings

logger = logging.getLogger(__name__)

DEFAULT_GEMINI_VISION_MODEL = "gemini-3.8-flash"
FALLBACK_GEMINI_VISION_MODELS: tuple[str, ...] = (
    "gemini-3.8-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-3-flash-preview",
)
DEFAULT_VISION_CASCADE_TIMEOUT_SECONDS = 20.0
_RETRIABLE_API_ERROR_CODES = {404, 429, 500, 502, 503, 504}
_TIMEOUT_API_ERROR_CODES = {408, 504}

SYSTEM_INSTRUCTION = (
    "You are a specialized sports nutrition AI. Analyze the food in the image. "
    "Identify the items, focusing on Indian cuisine and athletic staples. "
    "Estimate the portion size (e.g., '2 katoris', '150g'). "
    "Return ONLY a valid JSON array of objects with keys: "
    "`food_name` (string), `estimated_serving` (string), `confidence` ('high', 'medium', 'low')."
)

# Reference sets for non-live branches
# Sample candidates only for mode "demo"
DEMO_CANDIDATES: List[Dict[str, Any]] = [
    {"food_name": "Whole Wheat Roti", "estimated_serving": "2 rotis", "confidence": "high"},
    {"food_name": "Toor Dal Tadka", "estimated_serving": "1 katori (150g)", "confidence": "high"},
]

# Fallback mode returns NO candidates to avoid fabricating false defaults (Truth in UI)
FALLBACK_CANDIDATES: List[Dict[str, Any]] = []


@dataclass
class VisionAnalysisRaw:
    """Raw vision analysis result with provider/mode metadata."""

    candidates: List[Dict[str, Any]]
    provider: str = "gemini"   # "gemini" | "mock"
    mode: str = "live"         # "live" | "fallback" | "demo"
    model_name: Optional[str] = None


def get_gemini_client() -> genai.Client:
    """Return an initialized Google GenAI Client using settings.GEMINI_API_KEY."""
    api_key = settings.GEMINI_API_KEY
    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="GEMINI_API_KEY is not configured on the server",
        )
    return genai.Client(api_key=api_key)


def _clean_json_text(raw_text: str) -> str:
    """Strip markdown code block fences and isolate JSON payload."""
    text = (raw_text or "").strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text, flags=re.IGNORECASE)
        text = re.sub(r"\s*```$", "", text)
        text = text.strip()
    return text


def _build_candidate_models(configured_model: Optional[str]) -> List[str]:
    """Return ordered, deduplicated Gemini vision models starting with the configured primary."""
    primary = (configured_model or "").strip() or DEFAULT_GEMINI_VISION_MODEL
    candidates: List[str] = []
    for candidate in (primary, *FALLBACK_GEMINI_VISION_MODELS):
        if candidate and candidate not in candidates:
            candidates.append(candidate)
    return candidates


def _is_retriable_model_error(exc: genai_errors.APIError) -> bool:
    """True when API error reflects a deprecated/missing model or transient capacity spike."""
    code = getattr(exc, "code", None)
    if code in _RETRIABLE_API_ERROR_CODES:
        return True
    status_name = str(getattr(exc, "status", "") or "").upper()
    return status_name in {"NOT_FOUND", "UNAVAILABLE", "RESOURCE_EXHAUSTED", "INTERNAL"}


def _is_timeout_error(exc: Exception) -> bool:
    """True when exception indicates a request deadline or timeout occurred."""
    if isinstance(exc, (TimeoutError, httpx.TimeoutException)):
        return True
    if isinstance(exc, genai_errors.APIError):
        code = getattr(exc, "code", None)
        if code in _TIMEOUT_API_ERROR_CODES:
            return True
        status_name = str(getattr(exc, "status", "") or "").upper()
        if status_name in {"DEADLINE_EXCEEDED", "TIMEOUT"}:
            return True
    return False


def analyze_meal_image(
    image_bytes: bytes,
    mime_type: str = "image/jpeg",
    *,
    force_mode: Optional[str] = None,
    allow_fallback: bool = False,
) -> VisionAnalysisRaw:
    """Analyze a meal image using Gemini Flash and return detected candidate foods.

    Parameters:
      image_bytes: Raw binary bytes of uploaded image
      mime_type: MIME type of image (e.g. 'image/jpeg', 'image/png')
      force_mode: Optional override to test 'demo' or 'fallback' branches directly
      allow_fallback: If True, falls back to deterministic mock when Gemini call fails

    Returns:
      VisionAnalysisRaw with candidates list and provider/mode metadata.

    Raises:
      HTTPException on missing API key, network failure, invalid JSON output,
      or client force_mode rejected in production.
    """
    if not image_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Image bytes cannot be empty",
        )

    # In production, reject client force_mode overrides
    if settings.ENVIRONMENT.lower() == "production" and force_mode:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Client force_mode override is rejected in production",
        )

    # Branch: Demo Mode (Sample candidates)
    if force_mode == "demo":
        return VisionAnalysisRaw(
            candidates=list(DEMO_CANDIDATES),
            provider="mock",
            mode="demo",
            model_name=None,
        )

    # Branch: Forced Fallback Mode (NO candidates)
    if force_mode == "fallback":
        return VisionAnalysisRaw(
            candidates=[],
            provider="mock",
            mode="fallback",
            model_name=None,
        )

    configured_provider = (getattr(settings, "VISION_PROVIDER", "gemini") or "gemini").strip().lower()
    if configured_provider == "mock" and force_mode != "live":
        return VisionAnalysisRaw(
            candidates=[],
            provider="mock",
            mode="fallback",
            model_name=None,
        )

    # Branch: Live Gemini Call (primary configured model -> healthy Flash fallback)
    candidate_models = _build_candidate_models(settings.GEMINI_MODEL)

    try:
        client = get_gemini_client()
    except HTTPException:
        if allow_fallback:
            return VisionAnalysisRaw(
                candidates=[],
                provider="mock",
                mode="fallback",
                model_name=None,
            )
        raise

    response = None
    model_name = candidate_models[0]
    last_exc: Optional[Exception] = None
    raw_budget = getattr(
        settings,
        "VISION_CASCADE_TIMEOUT_SECONDS",
        DEFAULT_VISION_CASCADE_TIMEOUT_SECONDS,
    )
    total_budget_s = max(
        0.001,
        float(raw_budget if raw_budget is not None else DEFAULT_VISION_CASCADE_TIMEOUT_SECONDS),
    )
    cascade_deadline = time.monotonic() + total_budget_s
    timed_out = False

    for idx, candidate_model in enumerate(candidate_models):
        remaining_s = cascade_deadline - time.monotonic()
        if remaining_s <= 0:
            timed_out = True
            logger.warning(
                "Gemini Vision cascade time budget (%.2fs) exhausted before trying %s.",
                total_budget_s,
                candidate_model,
            )
            break

        remaining_ms = max(1, math.ceil(remaining_s * 1000))
        try:
            response = client.models.generate_content(
                model=candidate_model,
                contents=[
                    types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
                    "Analyze the food items in this meal and return the structured JSON array.",
                ],
                config=types.GenerateContentConfig(
                    system_instruction=SYSTEM_INSTRUCTION,
                    response_mime_type="application/json",
                    temperature=0.2,
                    http_options=types.HttpOptions(timeout=remaining_ms),
                ),
            )
            model_name = candidate_model
            break
        except HTTPException:
            if allow_fallback:
                return VisionAnalysisRaw(
                    candidates=[],
                    provider="mock",
                    mode="fallback",
                    model_name=None,
                )
            raise
        except genai_errors.APIError as exc:
            last_exc = exc
            has_next = idx + 1 < len(candidate_models)
            remaining_after = cascade_deadline - time.monotonic()
            is_timeout = _is_timeout_error(exc)

            if is_timeout and remaining_after <= 0:
                timed_out = True
                logger.warning(
                    "Gemini model %s timed out and cascade budget (%.2fs) is exhausted.",
                    candidate_model,
                    total_budget_s,
                )
                break

            if has_next and (_is_retriable_model_error(exc) or is_timeout) and remaining_after > 0:
                logger.warning(
                    "Gemini model %s unavailable (%s); trying next supported Flash model (%.2fs remaining).",
                    candidate_model,
                    getattr(exc, "code", None),
                    remaining_after,
                )
                continue

            if remaining_after <= 0 or is_timeout:
                timed_out = True
                break

            if allow_fallback:
                return VisionAnalysisRaw(
                    candidates=[],
                    provider="mock",
                    mode="fallback",
                    model_name=None,
                )
            logger.error("Gemini Vision API generation error: %s", exc, exc_info=True)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Gemini Vision API call failed: {str(exc)}",
            )
        except Exception as exc:
            last_exc = exc
            has_next = idx + 1 < len(candidate_models)
            remaining_after = cascade_deadline - time.monotonic()

            if _is_timeout_error(exc):
                if has_next and remaining_after > 0:
                    logger.warning(
                        "Gemini model %s timed out; trying next supported Flash model (%.2fs remaining).",
                        candidate_model,
                        remaining_after,
                    )
                    continue
                timed_out = True
                logger.warning(
                    "Gemini Vision cascade time budget (%.2fs) exceeded on %s.",
                    total_budget_s,
                    candidate_model,
                )
                break

            if allow_fallback:
                return VisionAnalysisRaw(
                    candidates=[],
                    provider="mock",
                    mode="fallback",
                    model_name=None,
                )
            logger.error("Gemini Vision API generation error: %s", exc, exc_info=True)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Gemini Vision API call failed: {str(exc)}",
            )

    if response is None:
        if allow_fallback:
            return VisionAnalysisRaw(
                candidates=[],
                provider="mock",
                mode="fallback",
                model_name=None,
            )
        if timed_out:
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail=f"Gemini Vision cascade timed out after {total_budget_s:.1f}s budget",
            )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gemini Vision API call failed: {str(last_exc)}",
        )

    raw_text = getattr(response, "text", "") or ""
    cleaned_json = _clean_json_text(raw_text)

    if not cleaned_json:
        if allow_fallback:
            return VisionAnalysisRaw(
                candidates=[],
                provider="mock",
                mode="fallback",
                model_name=None,
            )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gemini Vision returned an empty response",
        )

    try:
        parsed = json.loads(cleaned_json)
    except json.JSONDecodeError as err:
        if allow_fallback:
            return VisionAnalysisRaw(
                candidates=[],
                provider="mock",
                mode="fallback",
                model_name=None,
            )
        logger.error(f"Failed to parse Gemini response as JSON: {raw_text}")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gemini Vision response was not valid JSON: {str(err)}",
        )

    # Normalize response to a list of dicts
    candidates_list: List[Any]
    if isinstance(parsed, list):
        candidates_list = parsed
    elif isinstance(parsed, dict):
        for key in ("foods", "items", "candidates", "food_items", "meals"):
            if key in parsed and isinstance(parsed[key], list):
                candidates_list = parsed[key]
                break
        else:
            if "food_name" in parsed:
                candidates_list = [parsed]
            else:
                if allow_fallback:
                    return VisionAnalysisRaw(
                        candidates=[],
                        provider="mock",
                        mode="fallback",
                        model_name=None,
                    )
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail="Gemini Vision response did not contain a list of candidate items",
                )
    else:
        if allow_fallback:
            return VisionAnalysisRaw(
                candidates=[],
                provider="mock",
                mode="fallback",
                model_name=None,
            )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gemini Vision response must be a JSON array",
        )

    sanitized: List[Dict[str, Any]] = []
    for item in candidates_list:
        if not isinstance(item, dict):
            continue
        food_name = str(item.get("food_name") or "").strip()
        if not food_name:
            continue
        estimated_serving = str(item.get("estimated_serving") or "1 serving").strip()
        confidence = str(item.get("confidence") or "medium").strip().lower()
        if confidence not in ("high", "medium", "low"):
            confidence = "medium"

        sanitized.append({
            "food_name": food_name,
            "estimated_serving": estimated_serving,
            "confidence": confidence,
        })

    if not sanitized:
        if allow_fallback:
            return VisionAnalysisRaw(
                candidates=[],
                provider="mock",
                mode="fallback",
                model_name=None,
            )
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="No recognizable food items could be identified in the image",
        )

    return VisionAnalysisRaw(
        candidates=sanitized,
        provider="gemini",
        mode="live",
        model_name=model_name,
    )
