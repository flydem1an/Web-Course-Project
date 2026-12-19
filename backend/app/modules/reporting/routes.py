from datetime import date

from fastapi import APIRouter, Depends

from app.modules.identity.routes import require_admin
from app.modules.reporting.service import Dashboard, Report, report_for

router = APIRouter(prefix="/admin", tags=["Звітність"], dependencies=[Depends(require_admin)])


@router.get("/dashboard", response_model=Dashboard)
def dashboard(date_from: date, date_to: date):
    return report_for(date_from, date_to)


@router.get("/reports/appointments", response_model=Report)
def report(date_from: date, date_to: date):
    return report_for(date_from, date_to, daily=True)
