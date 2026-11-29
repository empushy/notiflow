"""Builds the decoder TEST fixture (sklearn-decoder-fixture.json, used by ../check_decoder.js) with real scikit-learn, from made-up training sentences (no real pushes),
so the browser inference can be checked against sklearn's own predict_proba."""
import json, sys
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression

train = [
    ("20% off all coats today", "percent_off", "named"),
    ("Save 30% on knitwear this weekend", "percent_off", "named"),
    ("Up to 50% off selected styles", "percent_off", "up_to"),
    ("Extra 15% off sale items", "percent_off", "named"),
    ("Up to 70% off everything", "percent_off", "up_to"),
    ("Free shipping on every order tonight", "free_shipping", "none"),
    ("Free delivery, no minimum spend", "free_shipping", "none"),
    ("Enjoy free shipping this weekend only", "free_shipping", "none"),
    ("Get 10 euro off when you spend 50", "flat", "none"),
    ("5 off your next order", "flat", "none"),
    ("Take 20 euro off orders over 100", "flat", "none"),
    ("Double points for members this week", "loyalty", "none"),
    ("Members get early access and bonus points", "loyalty", "none"),
    ("Your rewards are waiting, earn points today", "loyalty", "none"),
    ("Buy one get one free on tees", "bogo", "none"),
    ("Buy 2 get 1 free on beauty", "bogo", "none"),
    ("BOGO on all socks today", "bogo", "none"),
    ("New arrivals just landed", "none", "none"),
    ("Your order has shipped", "none", "none"),
    ("Discover the new winter collection", "none", "none"),
    ("Something new for you is here", "none", "none"),
]
texts = [t[0] for t in train]
vec = TfidfVectorizer(lowercase=True, ngram_range=(1, 2))
X = vec.fit_transform(texts)
models = {}
fitted = {}
for col, name in ((1, "offer_type"), (2, "discount")):
    y = [t[col] for t in train]
    clf = LogisticRegression(C=10, max_iter=2000).fit(X, y)
    fitted[name] = clf
    models[name] = {"classes": [str(c) for c in clf.classes_], "coef": [[round(float(v), 6) for v in r] for r in clf.coef_],
                    "intercept": [round(float(v), 6) for v in clf.intercept_]}

tests = ["Black Friday: 40% off everything in the app", "Free shipping all weekend", "Buy one get one free",
         "Earn double points today", "Take 10 euro off", "New in: winter boots", "Up to 60% off coats"]
Xt = vec.transform(tests)
tv = []
for i, t in enumerate(tests):
    exp = {}
    for name, clf in fitted.items():
        # recompute with the rounded weights so the fixture is self-consistent
        p = clf.predict_proba(Xt[i])[0]
        j = int(p.argmax())
        exp[name] = {"label": str(clf.classes_[j]), "proba": round(float(p[j]), 4)}
    tv.append({"text": t, "expected": exp})

vocab = {k: int(v) for k, v in vec.vocabulary_.items()}
out = {
    "_comment": "TEST FIXTURE. Made-up sentences, tiny sklearn model. Not real data. Never served.",
    "version": "fixture-1",
    "labels": {"offer_type": models["offer_type"]["classes"], "discount": models["discount"]["classes"]},
    "vocab": vocab,
    "idf": [round(float(v), 6) for v in vec.idf_],
    "tokenizer": {"lowercase": True, "ngram": [1, 2], "token_pattern": "(?u)\\b\\w\\w+\\b", "norm": "l2", "sublinear_tf": False},
    "models": models,
    "test_vectors": tv,
}
json.dump(out, open(sys.argv[1], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("ok", len(vocab), "terms")
