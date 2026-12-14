"""Merge downloaded datasets into one training file: data/urls_combined.csv
and build a fresh phishing-only test file: data/fresh_openphish.csv

Every dataset is converted to the same columns: url, label (1 = phishing), source

Sources (download into data/raw/ first):
  kaggle    data/urls.csv  (made by prepare_data.py)
  phiusiil  data/raw/phiusiil/PhiUSIIL_Phishing_URL_Dataset.csv
            https://archive.ics.uci.edu/static/public/967/phiusiil+phishing+url+dataset.zip
  openphish data/raw/openphish/feed.txt   https://openphish.com/feed.txt
            (kept out of training: used to test on brand-new phishing)

Run from backend/:  python ml/import_datasets.py
"""

from pathlib import Path

import pandas as pd

RAW = Path("data/raw")
# scheme and leading www. are removed from PhiUSIIL because every one of its
# legit URLs is "https://www.<domain>", which would let the model cheat
STRIP_RE = r"^(?:https?://)?(?:www\.)?"


def load_kaggle():
    df = pd.read_csv("data/urls.csv")
    return df.assign(source="kaggle")[["url", "label", "source"]]


def load_phiusiil():
    path = RAW / "phiusiil" / "PhiUSIIL_Phishing_URL_Dataset.csv"
    df = pd.read_csv(path, usecols=["URL", "label"])
    return pd.DataFrame(
        {
            "url": df["URL"].str.replace(STRIP_RE, "", regex=True),
            "label": (df["label"] == 0).astype(int),  # PhiUSIIL uses 0 = phishing
            "source": "phiusiil",
        }
    )


def load_openphish():
    path = RAW / "openphish" / "feed.txt"
    urls = [u.strip() for u in path.read_text().splitlines() if u.strip()]
    return pd.DataFrame({"url": urls, "label": 1, "source": "openphish"})


def clean(df):
    df = df.dropna(subset=["url", "label"])
    df = df[df["url"].str.strip() != ""]
    return df.drop_duplicates("url").reset_index(drop=True)


train = clean(pd.concat([load_kaggle(), load_phiusiil()]))
fresh = clean(load_openphish())
fresh = fresh[~fresh["url"].isin(train["url"])]  # never test on a training URL

train.to_csv("data/urls_combined.csv", index=False)
fresh.to_csv("data/fresh_openphish.csv", index=False)

print("data/urls_combined.csv")
print(train.groupby(["source", "label"]).size().unstack(fill_value=0))
print(f"total {len(train)} rows, {train['label'].mean():.1%} phishing")
print(f"\ndata/fresh_openphish.csv: {len(fresh)} phishing URLs (test only)")
