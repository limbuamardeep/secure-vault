import pandas as pd

df = pd.read_csv("data/raw/phishing_site_urls.csv")
print(df.columns.tolist(), df.shape)
print(df["Label"].value_counts())

out = pd.DataFrame(
    {"url": df["URL"], "label": (df["Label"] == "bad").astype(int)}
).drop_duplicates("url")

out.to_csv("data/urls.csv", index=False)
print(out["label"].value_counts())
print("share with a schema:", out["url"].str.startswith("http").mean())
