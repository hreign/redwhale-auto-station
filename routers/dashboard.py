"""仪表盘路由"""

from datetime import datetime

from fastapi import APIRouter, Depends, Request
from fastapi.responses import HTMLResponse
from fastapi.templating import Jinja2Templates
from sqlalchemy.orm import Session

from database import get_db
from models.material import Material
from models.publish_log import PublishLog
from models.task import Task

router = APIRouter()
templates = Jinja2Templates(directory="templates")


@router.get("/", response_class=HTMLResponse)
async def dashboard(request: Request, db: Session = Depends(get_db)):
    """仪表盘页面"""
    today = datetime.now().strftime("%Y-%m-%d")

    today_logs = db.query(PublishLog).filter(
        PublishLog.created_at >= today
    ).all()

    success_count = sum(1 for log in today_logs if log.status == "success")
    failed_count = sum(1 for log in today_logs if log.status == "failed")

    total_images = db.query(Material).count()

    task = db.query(Task).first()
    is_enabled = task.enabled if task else False

    return templates.TemplateResponse(
        request,
        "dashboard.html",
        {
            "success_count": success_count,
            "failed_count": failed_count,
            "total_images": total_images,
            "is_enabled": is_enabled,
        },
    )
