"""Evaluate the saved model on a different dataset (no retraining).

Usage (run from backend/):
    python ml/evaluate.py data/other.csv
    python ml/evaluate.py data/other.csv --url-col URL --label-col Label --phish-value bad
    python ml/evaluate.py data/other.csv --exclude-seen   # drop domains seen in training
"""

import argparse
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import classification_report, confusion_matrix, roc_auc_score

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.phishing import extract_features, ngram_text, registered_domains

parser = argparse.ArgumentParser()
parser.add_argument("csv", help="path to the dataset to test on")
parser.add_argument("--url-col", default="url")
parser.add_argument("--label-col", default="label")
parser.add_argument(
    "--phish-value",
    default="1",
    help="value in the label column that means phishing (e.g. 1, bad, phishing)",
)
parser.add_argument("--model", default="ml/model-16.joblib")
parser.add_argument(
    "--exclude-seen",
    action="store_true",
    help="drop rows whose domain appears in the training data (avoids leakage)",
)
parser.add_argument("--train-data", default="data/urls.csv", help="used by --exclude-seen")
parser.add_argument("--sample", type=int, help="randomly test on only N rows")
args = parser.parse_args()

# load and standardise the new dataset to url / label columns
raw = pd.read_csv(args.csv).dropna(subset=[args.url_col, args.label_col])
df = pd.DataFrame(
    {
        "url": raw[args.url_col].astype(str),
        "label": (raw[args.label_col].astype(str) == args.phish_value).astype(int),
    }
).drop_duplicates("url")

if args.sample and args.sample < len(df):
    df = df.sample(args.sample, random_state=42)

domains = df["url"].map(registered_domains)
if args.exclude_seen:
    seen = set(pd.read_csv(args.train_data)["url"].dropna().map(registered_domains))
    before = len(df)
    df, domains = df[~domains.isin(seen)], domains[~domains.isin(seen)]
    print(f"Dropped {before - len(df)} rows whose domain was in the training data")

df = df.reset_index(drop=True)
y = df["label"].values
print(f"Testing on {len(df)} rows: {y.sum()} phishing, {(y == 0).sum()} legit")
if len(df) == 0:
    sys.exit("No rows left to test")

bundle = joblib.load(args.model)

# build features exactly as train.py does
features = pd.DataFrame([extract_features(u) for u in df["url"]])
text_score = bundle["lr"].predict_proba(bundle["vec"].transform(df["url"].map(ngram_text)))[:, 1]
X = features.assign(ngram_score=text_score)[bundle["columns"]]

scores = bundle["model"].predict_proba(X)[:, 1]
threshold = bundle["threshold"]
predictions = (scores >= threshold).astype(int)
missed = df.loc[(y == 1) & (scores < 0.625), "url"]
print(missed.head(25).to_string())
print(f"\nThreshold from training: {threshold:.3f}")
if y.sum() == 0 or (y == 0).sum() == 0:
    # one class only (e.g. a phishing feed): accuracy is the only meaningful number
    name = "phishing caught" if y[0] == 1 else "legit correctly allowed"
    print(f"{name}: {(predictions == y).mean():.1%} of {len(y)}")
    sys.exit()

print(classification_report(y, predictions, target_names=["legit", "phishing"]))
print(confusion_matrix(y, predictions))
print(f"ROC AUC: {roc_auc_score(y, scores):.3f}")

legit = scores[y == 0]
print(f"Actual false positive rate: {(legit >= threshold).mean():.3%} (target was 2%)")
print(f"Threshold that would give 2% FPR on this data: {np.quantile(legit, 0.98):.3f}")
