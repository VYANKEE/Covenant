# Covenant

**Decisions, not scores.**

A credit-risk system that scores an application, calibrates the probability so it
means what it says, prices approving against declining under an explicit loss
function, and returns the cost-optimal action with the reasons behind it.

Most credit-scoring projects stop at a number. This one goes the rest of the way:
the number is only useful once someone decides where the line sits, and that line
should be placed by economics rather than by the 0.5 that comes free with
`predict()`.

---

## What is in here

```
CreditRisk/
├── model/                 trained artefacts the API loads at start-up
│   ├── credit_risk_model.pkl      isotonic-calibrated XGBoost pipeline
│   ├── model_config.json          feature order, thresholds, imputation values, test metrics
│   └── model_metrics.json         evaluation artefacts (generated — see below)
├── backend/               FastAPI inference service
│   ├── app/
│   │   ├── api/routes.py          HTTP surface
│   │   ├── services/registry.py   artefact loading + contract validation
│   │   ├── services/scoring.py    preprocessing → probability → policy → reason codes
│   │   ├── services/policy.py     cost-sensitive threshold search
│   │   ├── services/features.py   feature domain knowledge (labels, ranges, copy)
│   │   ├── core/errors.py         error envelope
│   │   ├── schemas.py             request/response contracts
│   │   └── config.py              environment configuration
│   └── tests/test_api.py          end-to-end tests against the real model
├── frontend/              React + Vite + GSAP interface
│   └── src/
│       ├── sections/              the scroll narrative
│       ├── components/charts/     hand-built SVG visualisations
│       ├── components/predict/    the underwriting workspace
│       └── lib/                   API client, formatting, motion helpers
├── ml/
│   ├── export_metrics.py          regenerate evaluation artefacts from the CSV
│   └── colab_export_cell.py       same, pasted at the end of the notebook
└── notebooks/                     the training notebook
```

---

## Running it

Two processes. Backend first.

### 1. Backend

```bash
cd backend
python -m venv .venv
# Windows
.venv\Scripts\activate
# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload
```

The API comes up on `http://127.0.0.1:8000`. Interactive docs at `/docs`,
health at `/api/health`.

On start-up it loads `model/credit_risk_model.pkl` and `model/model_config.json`,
checks that the feature order in the config matches the estimator, and reports
`"status": "degraded"` with a specific reason if anything is wrong rather than
failing silently.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The dev server proxies `/api` to port 8000, so no
CORS configuration is needed locally.

### 3. Evaluation artefacts (recommended)

The headline metrics (AUC, PR-AUC, KS) ship inside `model_config.json` and work
immediately. The curves, the model comparison, the score distribution and the
**live cost simulator** need one more file — the held-out predictions.

Easiest route: open the notebook, run it, then paste `ml/colab_export_cell.py`
as a final cell. It reuses what is already in memory, writes `model_metrics.json`
and downloads it. Drop that file into `model/` and restart the backend.

Locally, with `cs-training.csv` present:

```bash
python ml/export_metrics.py --data cs-training.csv --out model/model_metrics.json
```

Until that file exists the interface says so plainly in the affected sections. It
does not fabricate placeholder curves.

---

## The API

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Liveness, whether the model and metrics loaded |
| `GET` | `/api/model` | Feature schema, thresholds, imputation values, headline metrics |
| `GET` | `/api/metrics` | Evaluation artefacts + realised default rate per policy band |
| `POST` | `/api/score` | Score one application |
| `POST` | `/api/policy/simulate` | Re-derive the optimal threshold for given LGD / NIM |

### Scoring an application

```bash
curl -X POST http://127.0.0.1:8000/api/score \
  -H 'Content-Type: application/json' \
  -d '{
    "RevolvingUtilizationOfUnsecuredLines": 0.96,
    "age": 34,
    "NumberOfTime30-59DaysPastDueNotWorse": 2,
    "DebtRatio": 0.78,
    "MonthlyIncome": 2600,
    "NumberOfOpenCreditLinesAndLoans": 11,
    "NumberOfTimes90DaysLate": 1,
    "NumberRealEstateLoansOrLines": 0,
    "NumberOfTime60-89DaysPastDueNotWorse": 1,
    "NumberOfDependents": 3
  }'
```

Returns the calibrated probability, the policy band, per-unit expected loss and
margin, and ranked reason codes:

```json
{
  "probability": 0.5977,
  "band": "REJECT",
  "headline": "Decline",
  "drivers": [
    {
      "label": "90+ day delinquencies",
      "reason": "Serious 90+ day delinquencies already on record",
      "share": 0.274
    }
  ]
}
```

`MonthlyIncome` and `NumberOfDependents` accept `null` — they fall back to the
training median and mode recorded at fit time. Everything else is required and
range-checked; out-of-domain values come back as a `422` with the offending
field named.

---

## How the model was built

| | |
| --- | --- |
| Data | Kaggle "Give Me Some Credit" — 150,000 consumer credit files |
| Target | Serious delinquency within two years (6.7% positive rate) |
| Cleaning | One `age = 0` row dropped; 269 rows carrying the 96/98 sentinel codes in the delinquency counters dropped |
| Split | Stratified 80/20, seed 42, **before** imputation |
| Imputation | Training-split median income and modal dependents, persisted for serving |
| Candidates | Majority-class baseline, logistic regression, random forest, XGBoost |
| Selection | ROC-AUC, PR-AUC and KS — not accuracy |
| Tuning | Randomised search, 20 draws, 3-fold CV |
| Calibration | Isotonic regression, 3 folds |
| Policy | Threshold sweep minimising `FN × LGD + FP × NIM` |
| Explanations | Native XGBoost TreeSHAP contributions, averaged over the calibration folds |

### Held-out performance

| Metric | Value |
| --- | --- |
| ROC-AUC | 0.8596 |
| PR-AUC | 0.3926 |
| KS | 0.5621 |

Accuracy is deliberately not a headline metric. At a 6.7% base rate a model that
predicts "no default" for everyone is 93.3% accurate and catches nothing.

### Why the threshold is not 0.5

Loss given default for unsecured consumer credit is benchmarked around 60% of
exposure; net interest margin on a performing loan is around 5%. A missed default
therefore costs roughly **twelve times** a wrongly refused applicant, which pulls
the optimal cut-off far below 0.5. Both figures are exposed as inputs in the
interface and in `POST /api/policy/simulate`, because they are assumptions — a
real deployment substitutes the lender's own numbers and the threshold moves with
them.

---

## Tests

```bash
cd backend
pytest -q
```

Eight end-to-end tests run against the real pickle: model loading, the feature
contract, calibrated scoring, monotonicity between a safe and a risky profile,
imputation fallback, range rejection, unknown-field rejection, and the policy
endpoint.

---

## Limitations

This is a portfolio engineering project, not a regulated credit-scoring system.

- The training data is a public sample from one market and period; default
  behaviour drifts with the economy and this model has no monitoring or
  refit pipeline.
- The cost assumptions are industry benchmarks, not any lender's real figures.
- The dataset carries no protected attributes, so no fairness testing across
  protected groups was possible. Age is used explicitly, and proxies may exist.
- TreeSHAP attributions explain the model, not the borrower; they are not causal
  and are not adverse-action notices.

It should not be used to make decisions about real people.

---

## Configuration

Both halves read environment variables and ship `.env.example` files.

**backend/.env** — `MODEL_DIR`, `CORS_ORIGINS`, `LOG_LEVEL`
**frontend/.env** — `VITE_API_BASE` (leave empty to use the dev proxy)
