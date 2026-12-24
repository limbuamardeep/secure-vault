import os
from pathlib import Path
from urllib.parse import urlparse

import joblib
import pandas as pd

from . import _extrct, extract_features, ngram_text, normalize

BASE = Path(__file__).resolve().parents[2]
configured_model_path = Path(
    os.getenv("PHISHING_MODEL_PATH", "ml/model-16.joblib")
)
MODEL_PATH = (
    configured_model_path
    if configured_model_path.is_absolute()
    else BASE / configured_model_path
)
DEFAULT_THRESHOLD = 0.685
BLOCK_THRESHOLD = 0.9
_model = _columns = _vec = _lr = _trusted = None
_threshold = DEFAULT_THRESHOLD


def load():
    global _model, _columns, _vec, _lr, _trusted, _threshold
    if _model is not None:
        return
    bundle = joblib.load(MODEL_PATH)
    _model = bundle["model"]
    _columns = bundle["columns"]
    _vec = bundle["vec"]
    _lr = bundle["lr"]
    _threshold = bundle.get("threshold", DEFAULT_THRESHOLD)
    path = BASE / "data" / "trusted_domains.txt"
    _trusted = set(path.read_text().split()) if path.exists() else set()


def registered_domains(url: str) -> str:
    host = (urlparse(normalize(url)).hostname or "").lower()
    ext = _extrct(host)
    return f"{ext.domain}.{ext.suffix}" if ext.suffix else host


def predict(url: str) -> str:
    row = pd.DataFrame([extract_features(url)])
    row["ngram_score"] = _lr.predict_proba(_vec.transform([ngram_text(url)]))[0, 1]
    return float(_model.predict_proba(row[_columns])[0][1])

def check_url(url: str) -> dict:
    try:
        load()
    except FileNotFoundError:
        return {"phishing": False, "probability": 0.0, "level": "allow",
                "reason": "model unavailable"}

    if registered_domains(url) in _trusted:
        return {"phishing": False, "probability": 0.0, "level": "allow",
                "reason": "trusted domain"}

    prob = predict(url)

    if prob >= BLOCK_THRESHOLD:
        level = "block"
    elif prob >= _threshold:
        level = "warn"
    else:
        level = "allow"

    return {
        "phishing": prob >= _threshold,
        "probability": round(prob, 4),
        "level": level,
        "reason": "high confidence threshold met" if prob >= _threshold else "",
    }