from app.phishing import extract_features, registered_domains
from app.phishing.predict import BASE, trusted_domain


def test_extract_features_normalizes_url_without_scheme():
    features = extract_features("  example.com/account/login?user=42&next=home  ")

    assert features["url_length"] == len(
        "example.com/account/login?user=42&next=home"
    )
    assert features["host_length"] == len("example.com")
    assert features["path_length"] == len("/account/login")
    assert features["query_length"] == len("user=42&next=home")
    assert features["dot_count_host"] == 1
    assert features["subdomain_count"] == 0
    assert features["path_depth"] == 2
    assert features["param_count"] == 2
    assert features["is_https"] == 0
    assert features["has_port"] == 0


def test_extract_features_detects_suspicious_https_url():
    features = extract_features(
        "https://login.secure-bank.xyz:8443/verify?token=123&mode=1"
    )

    assert features["host_length"] == len("login.secure-bank.xyz")
    assert features["path_length"] == len("/verify")
    assert features["query_length"] == len("token=123&mode=1")
    assert features["hyphens_count"] == 1
    assert features["subdomain_count"] == 1
    assert features["path_depth"] == 1
    assert features["param_count"] == 2
    assert features["has_port"] == 1
    assert features["is_https"] == 1
    assert features["suspicious_tlds"] == 1
    assert features["keywords_in_host"] == 3
    assert features["host_entropy"] > 0


def test_extract_features_detects_ip_host_and_at_sign():
    features = extract_features("http://trusted@example.com/path")

    assert features["is_ip_host"] == 0
    assert features["has_at"] == 1
    assert features["has_port"] == 0
    assert features["host_length"] == len("example.com")


def test_extract_features_handles_ip_host_and_no_path_or_query():
    features = extract_features("http://192.168.1.10:8080")

    assert features["is_ip_host"] == 1
    assert features["has_port"] == 1
    assert features["path_length"] == 0
    assert features["path_depth"] == 0
    assert features["query_length"] == 0
    assert features["param_count"] == 0


def test_registered_domains_extracts_domain_from_url():
    assert registered_domains("https://login.secure-bank.xyz:8443/verify") == (
        "secure-bank.xyz"
    )


def test_registered_domains_handles_malformed_ipv6_url():
    assert registered_domains("http://[::1") == "%5b"

def test_trusted_list_does_not_cover_pages_on_shared_hosts():
    trusted = set((BASE / "data" / "trusted_domains.txt").read_text().split())

    assert trusted_domain("https://github.com/login") in trusted
    assert trusted_domain("https://www.bbc.co.uk") in trusted
    assert trusted_domain("https://evil.github.io/login") not in trusted
    assert trusted_domain("https://evil.vercel.app") not in trusted
