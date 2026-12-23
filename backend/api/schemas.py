"""Schemas Pydantic."""

from pydantic import BaseModel, Field, field_validator


class LoginRequest(BaseModel):
    email: str
    password: str

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


class AccountResponse(BaseModel):
    id: int
    name: str


class UserResponse(BaseModel):
    id: int
    email: str
    display_name: str
    is_admin: bool
    is_active: bool
    accounts: list[AccountResponse]


class UserCreate(BaseModel):
    email: str
    password: str = Field(min_length=8, max_length=128)
    display_name: str
    account_ids: list[int] = Field(default_factory=list)
    is_admin: bool = False

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


class UserUpdate(BaseModel):
    email: str | None = None
    password: str | None = Field(default=None, min_length=8, max_length=128)
    display_name: str | None = None
    account_ids: list[int] | None = None
    is_admin: bool | None = None
    is_active: bool | None = None

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str | None) -> str | None:
        return value.strip().lower() if value is not None else None


class AccountCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)


class AccountUpdate(BaseModel):
    name: str = Field(min_length=1, max_length=80)


class AccountWithCounts(AccountResponse):
    user_count: int = 0
    movement_count: int = 0


class MovementCreate(BaseModel):
    account_id: int
    date: str
    description: str = Field(min_length=1, max_length=500)
    amount: float
    category: str | None = None
    value_date: str | None = None
    extra: str = ""
    balance: float | None = None


class MovementUpdate(BaseModel):
    account_id: int | None = None
    date: str | None = None
    description: str | None = Field(default=None, min_length=1, max_length=500)
    amount: float | None = None
    category: str | None = None
    value_date: str | None = None
    extra: str | None = None
    balance: float | None = None


class MovementResponse(BaseModel):
    id: int
    account_id: int
    date: str
    value_date: str | None
    description: str
    extra: str | None
    amount: float
    balance: float | None
    category: str | None
    hash: str

    class Config:
        from_attributes = True


class IngestResult(BaseModel):
    inserted: int
    skipped_duplicates: int
    categorized: int
    errors: int


class DashboardSummary(BaseModel):
    income: float
    expenses: float
    savings: float


class CategoryResponse(BaseModel):
    id: int | None = None
    keyword: str
    category: str