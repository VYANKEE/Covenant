"""Feature domain knowledge.

The model was trained on the Kaggle "Give Me Some Credit" schema. Everything the
UI needs to render an intelligible input control lives here, so the frontend never
has to hardcode column names or ranges.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass


@dataclass(frozen=True)
class FeatureSpec:
    name: str
    label: str
    group: str
    description: str
    unit: str | None
    minimum: float
    maximum: float
    step: float
    default: float
    kind: str = "number"  # "number" | "ratio" | "currency" | "count"
    # Human phrasing used when this feature pushes risk up / down.
    reason_up: str = ""
    reason_down: str = ""
    # One plain-language sentence on why the model looks at this at all —
    # shown next to the field itself, not hidden behind a toggle.
    model_hint: str = ""


FEATURES: tuple[FeatureSpec, ...] = (
    FeatureSpec(
        name="RevolvingUtilizationOfUnsecuredLines",
        label="Revolving utilisation",
        group="Credit behaviour",
        description=(
            "Share of available unsecured credit currently drawn. 0.30 means the "
            "borrower is using 30% of their combined card and line limits."
        ),
        unit="ratio",
        minimum=0.0,
        maximum=2.0,
        step=0.01,
        default=0.30,
        kind="ratio",
        reason_up="Revolving credit utilisation is high relative to available limits",
        reason_down="Revolving credit utilisation is comfortably low",
        model_hint="This helps the model understand how much of their available credit the applicant is already leaning on.",
    ),
    FeatureSpec(
        name="age",
        label="Age",
        group="Applicant",
        description="Applicant age in years at the time of application.",
        unit="years",
        minimum=18,
        maximum=109,
        step=1,
        default=45,
        kind="count",
        reason_up="Younger applicant profile, associated with thinner credit history",
        reason_down="Older applicant profile, associated with longer credit history",
        model_hint="This helps the model understand how long a credit history the applicant has likely had time to build.",
    ),
    FeatureSpec(
        name="NumberOfTime30-59DaysPastDueNotWorse",
        label="30–59 day delinquencies",
        group="Repayment history",
        description="Times the borrower was 30–59 days late in the last two years.",
        unit="count",
        minimum=0,
        maximum=20,
        step=1,
        default=0,
        kind="count",
        reason_up="Repeated 30–59 day late payments on record",
        reason_down="No 30–59 day late payments on record",
        model_hint="This helps the model understand whether the applicant has a pattern of paying just a little late, before things get serious.",
    ),
    FeatureSpec(
        name="DebtRatio",
        label="Debt ratio",
        group="Leverage",
        description=(
            "Monthly debt obligations, alimony and living costs divided by monthly "
            "gross income. 0.40 means 40% of income is already committed."
        ),
        unit="ratio",
        minimum=0.0,
        maximum=5.0,
        step=0.01,
        default=0.40,
        kind="ratio",
        reason_up="A large share of monthly income is already committed to debt",
        reason_down="Debt obligations are small relative to income",
        model_hint="This helps the model understand how much financial room the applicant has left before a new loan payment becomes a strain.",
    ),
    FeatureSpec(
        name="MonthlyIncome",
        label="Monthly income",
        group="Applicant",
        description="Declared gross monthly income in the dataset's currency units.",
        unit="currency",
        minimum=0,
        maximum=50000,
        step=100,
        default=5400,
        kind="currency",
        reason_up="Monthly income is low relative to the portfolio",
        reason_down="Monthly income provides a healthy repayment buffer",
        model_hint="This helps the model understand the applicant's capacity to absorb a new repayment on top of what they already owe.",
    ),
    FeatureSpec(
        name="NumberOfOpenCreditLinesAndLoans",
        label="Open credit lines",
        group="Credit behaviour",
        description="Open loans and credit lines, including cards and instalment loans.",
        unit="count",
        minimum=0,
        maximum=58,
        step=1,
        default=8,
        kind="count",
        reason_up="A large number of simultaneously open credit lines",
        reason_down="A moderate, manageable number of open credit lines",
        model_hint="This helps the model understand how many separate credit relationships the applicant is currently juggling.",
    ),
    FeatureSpec(
        name="NumberOfTimes90DaysLate",
        label="90+ day delinquencies",
        group="Repayment history",
        description="Times the borrower was 90 or more days late — the strongest single signal.",
        unit="count",
        minimum=0,
        maximum=20,
        step=1,
        default=0,
        kind="count",
        reason_up="Serious 90+ day delinquencies already on record",
        reason_down="No 90+ day delinquencies on record",
        model_hint="This is the single strongest signal the model uses — a history of genuinely serious lateness, not just a slow payment.",
    ),
    FeatureSpec(
        name="NumberRealEstateLoansOrLines",
        label="Real-estate loans",
        group="Leverage",
        description="Mortgages and home equity lines held by the applicant.",
        unit="count",
        minimum=0,
        maximum=25,
        step=1,
        default=1,
        kind="count",
        reason_up="Unusually high number of property-backed obligations",
        reason_down="Property borrowing is within a normal range",
        model_hint="This helps the model understand how much of the applicant's existing debt is secured against property rather than unsecured.",
    ),
    FeatureSpec(
        name="NumberOfTime60-89DaysPastDueNotWorse",
        label="60–89 day delinquencies",
        group="Repayment history",
        description="Times the borrower was 60–89 days late in the last two years.",
        unit="count",
        minimum=0,
        maximum=20,
        step=1,
        default=0,
        kind="count",
        reason_up="Escalating 60–89 day late payments on record",
        reason_down="No 60–89 day late payments on record",
        model_hint="This helps the model understand whether lateness is escalating past the 30–59 day stage rather than being a one-off.",
    ),
    FeatureSpec(
        name="NumberOfDependents",
        label="Dependents",
        group="Applicant",
        description="People financially dependent on the applicant, excluding themselves.",
        unit="count",
        minimum=0,
        maximum=20,
        step=1,
        default=0,
        kind="count",
        reason_up="More dependents supported on the same income",
        reason_down="Few dependents supported on this income",
        model_hint="This helps the model understand how many people the applicant's income already has to stretch across.",
    ),
)


FEATURES_BY_NAME = {spec.name: spec for spec in FEATURES}

GROUP_ORDER = ("Applicant", "Credit behaviour", "Repayment history", "Leverage")


def feature_catalogue() -> list[dict]:
    return [asdict(spec) for spec in FEATURES]


# Illustrative input templates for the workspace. These are *inputs* only — every
# number shown to the user as an outcome is produced by the trained model.
EXAMPLE_APPLICANTS: tuple[dict, ...] = (
    {
        "id": "thin-file",
        "label": "Low-risk applicant",
        "note": "Young applicant, no delinquencies, modest income.",
        "values": {
            "RevolvingUtilizationOfUnsecuredLines": 0.22,
            "age": 27,
            "NumberOfTime30-59DaysPastDueNotWorse": 0,
            "DebtRatio": 0.31,
            "MonthlyIncome": 3200,
            "NumberOfOpenCreditLinesAndLoans": 4,
            "NumberOfTimes90DaysLate": 0,
            "NumberRealEstateLoansOrLines": 0,
            "NumberOfTime60-89DaysPastDueNotWorse": 0,
            "NumberOfDependents": 0,
        },
    },
    {
        "id": "established",
        "label": "Typical applicant",
        "note": "Mid-career, mortgage, low utilisation.",
        "values": {
            "RevolvingUtilizationOfUnsecuredLines": 0.11,
            "age": 52,
            "NumberOfTime30-59DaysPastDueNotWorse": 0,
            "DebtRatio": 0.28,
            "MonthlyIncome": 9800,
            "NumberOfOpenCreditLinesAndLoans": 9,
            "NumberOfTimes90DaysLate": 0,
            "NumberRealEstateLoansOrLines": 2,
            "NumberOfTime60-89DaysPastDueNotWorse": 0,
            "NumberOfDependents": 2,
        },
    },
    {
        "id": "stressed",
        "label": "High-risk applicant",
        "note": "Near-maxed limits with a recent delinquency pattern.",
        "values": {
            "RevolvingUtilizationOfUnsecuredLines": 0.96,
            "age": 34,
            "NumberOfTime30-59DaysPastDueNotWorse": 2,
            "DebtRatio": 0.78,
            "MonthlyIncome": 2600,
            "NumberOfOpenCreditLinesAndLoans": 11,
            "NumberOfTimes90DaysLate": 1,
            "NumberRealEstateLoansOrLines": 0,
            "NumberOfTime60-89DaysPastDueNotWorse": 1,
            "NumberOfDependents": 3,
        },
    },
)
