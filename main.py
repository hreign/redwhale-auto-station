"""小红鲸工作台 - 主应用入口"""

import logging
import sys
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from database import get_db, init_db
from routers import (
    api_router,
    articles_router,
    dashboard_router,
    logs_router,
    materials_router,
    settings_router,
)

# 全局日志配置 - 仅输出到 stdout，由启动脚本重定向到 .rwhale.log
# 避免与启动脚本的文件重定向产生 Windows 文件锁冲突
_log_format = "%(asctime)s %(levelname)s %(name)s: %(message)s"
logging.basicConfig(level=logging.INFO, format=_log_format, stream=sys.stdout)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()

    db = next(get_db())
    from services.scheduler import TaskScheduler
    scheduler = TaskScheduler(db)
    scheduler.start()
    app.state.scheduler = scheduler

    yield

    scheduler.stop()
    db.close()


app = FastAPI(
    title="小红鲸工作台",
    description="基于 xiaohongshu-skills 的个人社媒运营助理",
    version="2.0.0",
    lifespan=lifespan,
)

app.mount("/files/images", StaticFiles(directory="materials/images"), name="materials_images")

app.include_router(dashboard_router)
app.include_router(settings_router)
app.include_router(materials_router)
app.include_router(articles_router)
app.include_router(logs_router)
app.include_router(api_router)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=12580, reload=True)
