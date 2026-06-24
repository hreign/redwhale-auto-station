"""API路由"""

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from database import get_db
from models.publish_log import PublishLog
from services.publisher import Publisher
from services.scheduler import TaskScheduler

router = APIRouter(prefix="/api")


@router.get("/status")
async def get_status(request: Request):
    """获取系统状态"""
    scheduler: TaskScheduler = request.app.state.scheduler
    return scheduler.get_running_status()


@router.post("/tasks/{task_id}/execute")
async def execute_task(task_id: int, db: Session = Depends(get_db)):
    """立即执行任务"""
    publisher = Publisher(db)
    result = await publisher.execute_task(task_id)
    return result


@router.get("/materials/stats")
async def get_material_stats(db: Session = Depends(get_db)):
    """获取素材统计"""
    from services.material_sync import MaterialSync
    sync = MaterialSync(db)
    return sync.get_material_stats()


@router.get("/logs/stats")
async def get_log_stats(db: Session = Depends(get_db)):
    """获取日志统计"""
    success_count = db.query(PublishLog).filter(PublishLog.status == "success").count()
    failed_count = db.query(PublishLog).filter(PublishLog.status == "failed").count()
    timeout_count = db.query(PublishLog).filter(PublishLog.status == "timeout").count()

    return {
        "success": success_count,
        "failed": failed_count,
        "timeout": timeout_count,
    }
