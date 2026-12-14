import math
import re
from collections import Counter
from urllib.parse import urlparse

import tldextract

_extrct = tldextract.TLDExtract(suffix_list_urls=())

SCHEME_RE = re.compile(r"^[a-zA-Z][a-zA-Z0-9+.-]*://")

SUSPICIOUS_TLDS = {"tk", "ml", "ga", "cf", "gq", "xyz", "top", "click", "work", "zip"}
KEYWORDS = (
    "login",
    "signin",
    "verify",
    "secure",
    "account",
    "update",
    "bank",
    "confirm",
    "password",
    "wallet",
)


def normalize(url: str) -> str:
    url = url.strip()
    if not re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*://", url):
        url = "http://" + url
    return url


def _entroy(s: str) -> float:
    if not s:
        return 0.0
    n = len(s)
    return -sum(c / n * math.log2(c / n) for c in Counter(s).values())


def _safe_parse(url: str):
    """urlparse raises ValueError ("Invalid IPv6 URL") on stray/unbalanced
    brackets, which are common in malformed phishing URLs. Escape them and retry."""
    try:
        return urlparse(url)
    except ValueError:
        return urlparse(url.replace("[", "%5B").replace("]", "%5D"))


def _safe_port(p) -> int | None:
    try:
        return p.port
    except ValueError:  # non-numeric or out-of-range port
        return None


def ngram_text(url: str) -> str:
    s = SCHEME_RE.sub("", normalize(url)).lower()
    return s.removeprefix("www.")


def registered_domains(url: str) -> str:
    host = (_safe_parse(normalize(url)).hostname or "").lower()
    ext = _extrct(host)
    return f"{ext.domain}.{ext.suffix}" if ext.suffix else host


def extract_features(url: str) -> dict:
    url = normalize(url)
    bare = SCHEME_RE.sub("", url)
    p = _safe_parse(url)
    host = (p.hostname or "").lower()
    ext = _extrct(host)
    subdomains = [s for s in ext.subdomain.split(".") if s]
    path = p.path or ""

    return {
        "url_length": len(bare),
        "host_length": len(host),
        "path_length": len(path),
        "query_length": len(p.query),
        "dot_count_host": host.count("."),
        "hyphens_count": host.count("-"),
        "digit_url_ratio": sum(c.isdigit() for c in bare) / max(len(bare), 1),
        "subdomain_count": len(subdomains),
        "path_depth": len([s for s in path.split("/") if s]),
        "param_count": len([s for s in p.query.split("&") if s]),
        "has_at": int("@" in url),
        "has_port": int(_safe_port(p) is not None),
        "is_ip_host": int(bool(re.fullmatch(r"(?:\d{1,3}\.){3}\d{1,3}", host))),
        "is_https": int(p.scheme == "https"),
        "suspicious_tlds": int(ext.suffix.split(".")[-1] in SUSPICIOUS_TLDS),
        "keywords_in_host": sum(k in host for k in KEYWORDS),
        "host_entropy": _entroy(host),
    }
