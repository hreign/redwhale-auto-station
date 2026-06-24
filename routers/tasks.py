"""发布设置路由"""

import json

from fastapi import APIRouter, Depends, Form, Request
from fastapi.responses import HTMLResponse, Response
from fastapi.templating import Jinja2Templates
from sqlalchemy.orm import Session

from config import ConfigManager
from database import get_db

router = APIRouter()
templates = Jinja2Templates(directory="templates")


@router.get("/settings", response_class=HTMLResponse)
async def settings_page(request: Request, db: Session = Depends(get_db)):
    """发布设置页面"""
    config = ConfigManager(db)
    task = config.get_or_create_task()
    tags = config.get_tags()

    tag_rules = json.loads(task.tag_rules) if task.tag_rules else []
    time_rules = json.loads(task.time_rules) if task.time_rules else []

    return templates.TemplateResponse(
        request,
        "settings.html",
        {
            "task": task,
            "tag_rules": tag_rules,
            "time_rules": time_rules,
            "tags": tags,
        },
    )


@router.post("/settings")
async def update_settings(
    request: Request,
    enabled: bool = Form(True),
    db: Session = Depends(get_db),
):
    """更新发布设置"""
    config = ConfigManager(db)
    form_data = await request.form()

    # 解析时间规则
    time_start_times = form_data.getlist("time_rule_start")
    time_end_times = form_data.getlist("time_rule_end")
    time_counts = form_data.getlist("time_rule_count")

    time_rules = []
    for st, et, cnt in zip(time_start_times, time_end_times, time_counts):
        if st and et and cnt:
            time_rules.append({"start_time": st, "end_time": et, "count": int(cnt)})

    # 解析标签规则
    tag_names = form_data.getlist("tag_rule_tag")
    operators = form_data.getlist("tag_rule_operator")
    counts = form_data.getlist("tag_rule_count")

    tag_rules = []
    for tag, op, cnt in zip(tag_names, operators, counts):
        if tag and op and cnt:
            tag_rules.append({"tag": tag, "operator": op, "count": int(cnt)})

    # 确保至少有 2 个 tag_rule_count 用于标签规则索引（标签规则从索引 1 开始）
    # 表单中 tag_rule_* 和 time_rule_* 是分开的，不会有冲突

    min_images = int(form_data.get("min_images", 1))
    max_images = int(form_data.get("max_images", 9))

    task_data = {
        "time_rules": time_rules,
        "tag_rules": tag_rules,
        "min_images": min_images,
        "max_images": max_images,
        "enabled": enabled,
    }

    config.update_task(task_data)

    from services.scheduler import TaskScheduler
    scheduler: TaskScheduler = request.app.state.scheduler
    scheduler.refresh_schedule()

    trigger = {"showToast": ["设置已保存", "success"]}
    return Response(status_code=200, headers={"HX-Trigger": json.dumps(trigger)})
