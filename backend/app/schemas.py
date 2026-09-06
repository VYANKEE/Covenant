"""Request/response contracts. Field bounds mirror the training domain."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class ApplicationIn(BaseModel):
    """A single credit application, in the schema the model was trained on."""

    model_config = ConfigDict(populate_by_name=True, extra="forbid")

    revolving_utilization: float = Field(
        ..., ge=0, le=50, alias="RevolvingUtilizationOfUnsecuredLines"
    )
    age: int = Field(..., ge=18, le=109)
    late_30_59: int = Field(
        ..., ge=0, le=90, alias="NumberOfTime30-59DaysPastDueNotWorse"
    )
    debt_ratio: float = Field(..., ge=0, le=100000, alias="DebtRatio")
    monthly_income: float | None = Field(
        None, ge=0, le=10_000_000, alias="MonthlyIncome"
    )
    open_credit_lines: int = Field(
        ..., ge=0, le=100, alias="NumberOfOpenCreditLinesAndLoans"
    )
    late_90: int = Field(..., ge=0, le=90, alias="NumberOfTimes90DaysLate")
    real_estate_loans: int = Field(
        ..., ge=0, le=60, alias="NumberRealEstateLoansOrLines"
    )
    late_60_89: int = Field(
        ..., ge=0, le=90, alias="NumberOfTime60-89DaysPastDueNotWorse"
    )
    dependents: float | None = Field(None, ge=0, le=30, alias="NumberOfDependents")

    def to_model_payload(self) -> dict[str, float | None]:
        return {
            "RevolvingUtilizationOfUnsecuredLines": self.revolving_utilization,
            "age": self.age,
            "NumberOfTime30-59DaysPastDueNotWorse": self.late_30_59,
            "DebtRatio": self.debt_ratio,
            "MonthlyIncome": self.monthly_income,
            "NumberOfOpenCreditLinesAndLoans": self.open_credit_lines,
            "NumberOfTimes90DaysLate": self.late_90,
            "NumberRealEstateLoansOrLines": self.real_estate_loans,
            "NumberOfTime60-89DaysPastDueNotWorse": self.late_60_89,
            "NumberOfDependents": self.dependents,
        }


class Contribution(BaseModel):
    feature: str
    label: str
    value: float
    contribution: float
    share: float
    direction: str
    reason: str


class Thresholds(BaseModel):
    approve_below: float
    reject_at_or_above: float


class Economics(BaseModel):
    lgd: float
    nim: float
    expected_loss_per_unit: float
    expected_margin_per_unit: float
    net_expected_value_per_unit: float


class ScoreOut(BaseModel):
    probability: float
    band: str
    headline: str
    summary: str
    thresholds: Thresholds
    economics: Economics
    drivers: list[Contribution]
    mitigants: list[Contribution]
    contributions: list[Contribution]
    inputs_used: dict[str, float]
    latency_ms: float


class PolicyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    lgd: float = Field(
        0.60, gt=0, le=1, description="Loss given default, as a share of exposure."
    )
    nim: float = Field(
        0.05, gt=0, le=1, description="Net interest margin earned on a performing loan."
    )


class HealthOut(BaseModel):
    status: str
    model_loaded: bool
    metrics_loaded: bool
    version: str
    detail: str | None = None


class ModelInfoOut(BaseModel):
    name: str
    version: str
    estimator: str
    features: list[dict[str, Any]]
    groups: list[str]
    thresholds: Thresholds
    imputation: dict[str, float]
    headline_metrics: dict[str, float]
    cost_assumptions: dict[str, float]
    examples: list[dict[str, Any]]
    metrics_available: bool
