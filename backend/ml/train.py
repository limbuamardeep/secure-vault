"""Train the model
Use two model stacked upon each other lr first then random forest
"""

import argparse
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, confusion_matrix
from sklearn.model_selection import GroupKFold, GroupShuffleSplit, cross_val_predict

# add the project root to the import path so "app" can be found
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.phishing import extract_features, ngram_text, registered_domains

TARGET_FPR = 0.02  # wrongly flag at most about 2% of legit URLs


def make_forest():
    return RandomForestClassifier(
        n_estimators=16,  # number of trees
        max_depth=20,  # limit how deep each tree can grow
        class_weight="balanced_subsample",  # handle uneven legit/phishing counts
        n_jobs=1,  # use one CPU core
        random_state=42,  # same result every run
    )


def out_of_fold_scores(model, X, y, groups):
    """Score each row with a model that never saw that row's domain."""
    probabilities = cross_val_predict(
        model, X, y, groups=groups, cv=GroupKFold(n_splits=5), method="predict_proba"
    )
    return probabilities[:, 1]  # probability of phishing


def report(name, y_true, predictions):
    print(f"\n {name}")
    print(
        classification_report(y_true, predictions, target_names=["legit", "phishing"])
    )
    # rows are the true answers, columns are the predictions
    print(confusion_matrix(y_true, predictions))


parser = argparse.ArgumentParser()
parser.add_argument("--data", default="data/urls_combined.csv", help="CSV with url,label columns")
parser.add_argument("--out", default="ml/model-16.joblib", help="where to save the model")
args = parser.parse_args()

# load data and drop duplicates and na
df = pd.read_csv(args.data).dropna(subset=["url", "label"]).drop_duplicates("url")
df = df.reset_index(drop=True)  # reset index from 0
y = df["label"].astype(int)  # answers: 0 as legit and 1 as phishing

print("Extracting features...")
# gets row of features
features = pd.DataFrame([extract_features(url) for url in df["url"]])
features = features.drop(columns=["is_https"])  # drop is_https hint
texts = df["url"].map(ngram_text)  # prepare url for logistic regression
domains = df["url"].map(registered_domains)  # get each link main domain

# split the test and training data 80%-20% split based on domain,
# so the same domain is never on both sides
splitter = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
# gets row number for test and train
train, test = next(splitter.split(features, y, domains))
# answer for each side, locates the true or false values for phishing
y_train, y_test = y.iloc[train], y.iloc[test]
train_domains = domains.iloc[train].values  # get the domains for the training row

# turns text into number
vectorizer = TfidfVectorizer(
    analyzer="char",  # check characters
    ngram_range=(3, 5),  # divide into chunks of 3 to 5 characters
    min_df=20,  # ignore chunks if found in fewer than 20 links
    max_features=100_000,  # maximum 100,000 chunks
    sublinear_tf=True,  # make repeat chunk have less value
    dtype=np.float32,  # reduce the size required for storage to type of float 32 bits
)
# contains the number each row for a url and column for chunk
text_train = vectorizer.fit_transform(texts.iloc[train])
# same for test urls (uses only the chunks learned from training)
text_test = vectorizer.transform(texts.iloc[test])

text_model = LogisticRegression(max_iter=1000, class_weight="balanced")
# get scores for training urls from models that haven't seen their domain
train_text_score = out_of_fold_scores(text_model, text_train, y_train, train_domains)
# train the logistic Regression model on the training url
text_model.fit(text_train, y_train)
# predict the test url in terms of legit and phishing and keep only the phishing score
test_text_score = text_model.predict_proba(text_test)[:, 1]

# use the train_text_score obtained from out of fold url
X_train = features.iloc[train].assign(ngram_score=train_text_score)
# use the ngram score of tested url after using trained lr model to predict
X_test = features.iloc[test].assign(ngram_score=test_text_score)

# use the output of lr of out of fold data to make stacked random forest
forest = make_forest().fit(X_train, y_train)

# chose which threshold to implement
print("\nChoosing threshold...")
scores = out_of_fold_scores(make_forest(), X_train, y_train, train_domains)
legit_scores = scores[y_train.values == 0]  # scores given to legit urls
# the score that about 98% of legit urls fall below
threshold = float(np.quantile(legit_scores, 1 - TARGET_FPR))
print(f"Chosen threshold: {threshold:.3f}")

# final predicitions
# flag as phishing (1) if the score reaches the threshold
predictions = (forest.predict_proba(X_test)[:, 1] >= threshold).astype(int)
report(f"stacked random forest @ {threshold:.3f}", y_test, predictions)

#result per datasets
if "source" in df.columns:
    test_sources = df["source"].iloc[test].values
    for source in sorted(set(test_sources)):
        rows = test_sources == source
        report(f"source: {source}", y_test[rows], predictions[rows])

# which features the forest relied on most
for score, name in sorted(
    zip(forest.feature_importances_, X_train.columns), reverse=True
):
    print(f"{name:20s} {score:.3f}")

# save model
joblib.dump(
    {
        "model": forest,
        "columns": list(X_train.columns),
        "vec": vectorizer,
        "lr": text_model,
        "threshold": threshold,
    },
    args.out,
)
print(f"\nSaved model to {args.out}")
