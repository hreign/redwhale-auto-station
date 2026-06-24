from routers.api import router as api_router
from routers.articles import router as articles_router
from routers.dashboard import router as dashboard_router
from routers.logs import router as logs_router
from routers.materials import router as materials_router
from routers.tasks import router as settings_router

__all__ = [
    "api_router",
    "articles_router",
    "dashboard_router",
    "logs_router",
    "materials_router",
    "settings_router",
]
