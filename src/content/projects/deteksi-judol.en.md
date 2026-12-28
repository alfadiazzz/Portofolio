---
slug: "deteksi-judol"
locale: "en"
title: "Online Gambling Spam Detection"
summary: "IndoBERT trained on 8,934 Indonesian YouTube comments to spot online gambling promotions, then tested on site names it had never seen."
question: "Does the model recognize the patterns of online gambling promotion, or does it only memorize site names? Site names keep changing, so a model that only knows names soon goes stale."
findings:
  - value: "87.3%"
    label: "of promotions for new sites caught by IndoBERT (98.4% for sites seen in training)"
  - value: "44.0%"
    label: "of promotions for new sites caught by the light model (94.9% for sites seen in training)"
  - value: "4.2%"
    label: "of ordinary messages from another source wrongly flagged by IndoBERT, 0.15% by the light model"
  - value: "8,934"
    label: "YouTube comments used for training and testing"
role: "Model training, evaluation, and demo"
kind: "data"
featured: false
order: 3
group: false
image: "/projects/deteksi-judol.png"
stack:
  - "Python"
  - "PyTorch"
  - "Transformers (IndoBERT)"
  - "scikit-learn"
  - "pandas"
  - "Gradio"
  - "Jupyter"
  - "pytest"
links:
  repo: "https://github.com/alfadiazzz/deteksi-judol"
  notebook: "https://github.com/alfadiazzz/deteksi-judol/blob/main/laporan.ipynb"
---

## Data

- **Training and testing:** the [Judi Online](https://www.kaggle.com/datasets/yaemico/judionline) dataset from Kaggle, made of YouTube video comments. After removing duplicates and texts with conflicting labels, 8,934 comments remain, 2,918 of them promotions.
- **Testing on another source:** the [Deteksi Judi Online](https://www.kaggle.com/datasets/yaemico/deteksi-judi-online) dataset, one YouTube live chat with 2,656 ordinary messages and 36 promotions. It was never used for training.
- **Label check:** 100 comments were labeled again without looking at the original label, and 96% matched.

The raw data and the model are not in the repository. Site names are censored in the report.

## Method

1. **Two models.** A fine-tuned [IndoBERT](https://huggingface.co/indobenchmark/indobert-base-p1) is compared with a light model: TF-IDF on character chunks plus Logistic Regression.
2. **Three ways to split the data, 5 folds each.** Random, new videos, and new sites. In the new-site test, promotions for one site appear in a single fold only, so the model is tested on names it has never seen.
3. **The verdict thresholds were fixed before training.** If the catch on new sites drops by less than 5 points, the model recognizes patterns. A drop of 5 to 15 points means mixed, and more than 15 points means it memorized names.
4. **Two extra tests.** Both models were tried on a live chat from another source, then on promotions whose site name was disguised with digits, spaces, or look-alike letters.
5. **Demo.** A Gradio page rates one comment and highlights the most influential words. The picture above is that demo, with a made-up site name.

## Findings

### 1. A random split hides the difference

With a random split, the two models have nearly the same F1: 96.2% and 96.7%. On new sites the light model falls to 66.9%, while IndoBERT holds at 92.8%.

<!-- chart: judol-tests -->

### 2. IndoBERT does more than memorize names

IndoBERT's catch drops by 11.1 points on new sites, so its verdict is "mixed". The light model drops by 50.9 points, so its verdict is "memorized names".

<!-- chart: judol-recall -->

Part of that lead comes from IndoBERT being quicker to flag. With both models set to flag about 1% of ordinary comments, the gap on new sites shrinks to 15.1 points (88.5% against 73.4%). This was computed after the results were known, so the verdicts above stand.

### 3. On another source, false flags are hard to predict

On the live chat, IndoBERT flags 4.2% of ordinary messages on average, against 0.15% for the light model. Five IndoBERT models that differ only in their training data flag anywhere from 0.15% to 11.7%. The one that flags most also catches the most promotions, 29 of 36. The light model catches only 2.

<!-- chart: judol-chat -->

### 4. Disguised names slip past the light model more often

When site names are written in disguise, IndoBERT's catch drops by at most 9.0 points and the light model's by 36.3 points.

## Recommendations

1. **Use it to flag, not to delete.** Some wrongly flagged comments are complaints or jokes about gambling. A person should still make the final call.
2. **Test with site names the model has never seen.** A random split alone would make the light model look just as good.
3. **Measure false flags where the model will be used,** then set the threshold there. One average is not enough, because results vary widely between models.

## Limitations

- **One dataset, one live chat.** The three main tests use comments from the same dataset, and the other source has only 36 promotions.
- **One site dominates.** It appears in 36% of promotions. When it is the new site, the model also trains on the fewest promotions, so the two causes cannot be separated.
- **Some small sites are missing** from the name list, so they can appear in both training and test data.
- **Labels can be wrong.** The recheck covered only 100 comments and was done by one person.
- **No significance test.** Scores come from 5 folds with a single seed.
