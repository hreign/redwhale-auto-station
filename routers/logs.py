"""日志路由"""

from fastapi import APIRouter, Depends, Request
from fastapi.responses import HTMLResponse
from fastapi.templating import Jinja2Templates
from sqlalchemy.orm import Session

from database import get_db
from models.publish_log import PublishLog

router = APIRouter()
templates = Jinja2Templates(directory="templates")


@router.get("/logs", response_class=HTMLResponse)
async def log_list(
    request: Request,
    page: int = 1,
    status: str | None = None,
    db: Session = Depends(get_db),
):
    """日志列表页面"""
    query = db.query(PublishLog)

    if status:
        query = query.filter(PublishLog.status == status)

    # 分页
    total = query.count()
    per_page = 20
    logs = query.order_by(PublishLog.created_at.desc()).offset(
        (page - 1) * per_page
    ).limit(per_page).all()

    total_pages = (total + per_page - 1) // per_page

    # 统计
    success_count = db.query(PublishLog).filter(PublishLog.status == "success").count()
    failed_count = db.query(PublishLog).filter(PublishLog.status == "failed").count()
    timeout_count = db.query(PublishLog).filter(PublishLog.status == "timeout").count()

    return templates.TemplateResponse(
        request,
        "logs.html",
        {
            "logs": logs,
            "total": total,
            "page": page,
            "total_pages": total_pages,
            "success_count": success_count,
            "failed_count": failed_count,
            "timeout_count": timeout_count,
            "current_status": status,
        },
    )
