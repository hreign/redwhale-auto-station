"""发布调度系统"""

import json
from datetime import date, datetime

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from sqlalchemy.orm import Session

from database import SessionLocal
from models.publish_log import PublishLog
from models.task import Task
from services.publisher import Publisher
from services.utils import get_total_article_count


class _TaskLock:
    """任务执行锁，防止并发执行同一任务"""
    def __init__(self):
        self._running: set[int] = set()

    def acquire(self, task_id: int) -> bool:
        if task_id in self._running:
            return False
        self._running.add(task_id)
        return True

    def release(self, task_id: int):
        self._running.discard(task_id)

    def is_running(self, task_id: int) -> bool:
        return task_id in self._running


class TaskScheduler:
    def __init__(self, db: Session):
        self.scheduler = AsyncIOScheduler()
        self.publisher = Publisher(db)
        self._task_lock = _TaskLock()
        self._current_publisher: Publisher | None = None

    def start(self):
        """启动调度器"""
        self.scheduler.start()
        self._schedule_enabled_tasks()

    def stop(self):
        """停止调度器"""
        self.scheduler.shutdown()

    def _schedule_enabled_tasks(self):
        """调度所有启用的任务"""
        db = SessionLocal()
        try:
            enabled_tasks = db.query(Task).filter(Task.enabled == True).all()
            enabled_task_ids = {task.id for task in enabled_tasks}

            existing_jobs = self.scheduler.get_jobs()
            for job in existing_jobs:
                if job.id.startswith("task_"):
                    job_task_id = int(job.id.split("_")[1])
                    if job_task_id not in enabled_task_ids:
                        self.scheduler.remove_job(job.id)

            for task in enabled_tasks:
                self.schedule_task(task)
        finally:
            db.close()

    def schedule_task(self, task: Task):
        """调度单个任务 - 为每个时间规则创建独立的 CronTrigger"""
        rules = json.loads(task.time_rules) if task.time_rules else []
        if not rules:
            return

        for idx, rule in enumerate(rules):
            job_id = f"task_{task.id}_rule_{idx}"

            if self.scheduler.get_job(job_id):
                self.scheduler.remove_job(job_id)

            start_hour, start_minute = map(int, rule["start_time"].split(":"))

            self.scheduler.add_job(
                self._execute_task,
                CronTrigger(hour=start_hour, minute=start_minute),
                args=[task.id, idx],
                id=job_id,
                name=f"任务{task.id}-规则{idx}",
                misfire_grace_time=3600,
            )

    async def _execute_task(self, task_id: int, rule_idx: int = 0):
        """执行任务"""
        if not self._task_lock.acquire(task_id):
            print(f"任务 {task_id} 跳过：已有相同任务正在执行")
            return

        db = SessionLocal()
        try:
            task = db.query(Task).filter(Task.id == task_id).first()
            if not task or not task.enabled:
                return

            rules = json.loads(task.time_rules) if task.time_rules else []
            if rule_idx >= len(rules):
                return

            rule = rules[rule_idx]
            daily_quota = get_total_article_count(task)

            today_start = datetime.combine(date.today(), datetime.min.time())
            today_count = db.query(PublishLog).filter(
                PublishLog.task_id == task.id,
                PublishLog.created_at >= today_start,
            ).count()

            if today_count >= daily_quota:
                print(f"任务 {task.id} 今日已执行 {today_count}/{daily_quota} 次，跳过")
                return

            now = datetime.now()
            start_hour, start_minute = map(int, rule["start_time"].split(":"))
            end_hour, end_minute = map(int, rule["end_time"].split(":"))

            window_start = now.replace(hour=start_hour, minute=start_minute, second=0, microsecond=0)
            window_end = now.replace(hour=end_hour, minute=end_minute, second=0, microsecond=0)

            if not (window_start <= now <= window_end):
                print(f"任务 {task.id} 规则 {rule_idx} 不在时间窗口内，跳过")
                return

            print(f"开始执行任务 {task.id} 规则 {rule_idx} (今日已执行 {today_count}/{daily_quota})")
            publisher = Publisher(db)
            self._current_publisher = publisher
            result = await publisher.execute_task(task_id)
            if not result.get("success"):
                print(f"任务 {task.id} 规则 {rule_idx} 执行失败: {result.get('error', '未知错误')}")
        finally:
            db.close()
            self._task_lock.release(task_id)

    def get_running_status(self) -> dict:
        """获取运行状态"""
        p = self._current_publisher
        is_running = p.is_running if p else False
        current_task_id = p.current_task_id if p and p.is_running else None
        return {
            "is_running": is_running,
            "current_task_id": current_task_id,
            "scheduled_jobs": len(self.scheduler.get_jobs()),
            "running_tasks": list(self._task_lock._running),
        }

    def refresh_schedule(self):
        """刷新调度 - 重新加载所有启用任务并清理已禁用任务"""
        self._schedule_enabled_tasks()
