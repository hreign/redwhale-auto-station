"""素材管理路由"""

import json
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile
from fastapi.responses import HTMLResponse, Response
from fastapi.templating import Jinja2Templates
from sqlalchemy.orm import Session

from config import ConfigManager
from database import get_db
from services.material_sync import MaterialSync

router = APIRouter()
templates = Jinja2Templates(directory="templates")


def _toast_response(message: str, refresh: bool = False) -> Response:
    trigger = {"showToast": [message, "success"]}
    headers = {"HX-Trigger": json.dumps(trigger)}
    if refresh:
        headers["HX-Refresh"] = "true"
    return Response(status_code=200, headers=headers)


@router.get("/materials", response_class=HTMLResponse)
async def material_list(
    request: Request,
    tag: str | None = None,
    page: int = 1,
    db: Session = Depends(get_db),
):
    """素材列表页面"""
    sync = MaterialSync(db)
    config = ConfigManager(db)

    sync.sync_materials()

    result = sync.get_materials(tag=tag, page=page)
    stats = sync.get_material_stats()
    tags = config.get_tags()

    return templates.TemplateResponse(
        request,
        "materials.html",
        {
            "materials": result["materials"],
            "total": result["total"],
            "page": result["page"],
            "total_pages": result["total_pages"],
            "stats": stats,
            "tags": tags,
            "current_tag": tag,
        },
    )


@router.post("/materials/sync")
async def sync_materials(db: Session = Depends(get_db)):
    sync = MaterialSync(db)
    sync.sync_materials()
    return _toast_response("素材同步完成", refresh=True)


@router.post("/materials/upload")
async def upload_materials(
    files: list[UploadFile] = File(...),
    tag: str = Form(""),
    db: Session = Depends(get_db),
):
    """批量上传图片"""
    image_exts = {".jpg", ".jpeg", ".png", ".gif", ".bmp", ".webp"}
    save_dir = Path("materials/images") / tag if tag else Path("materials/images")
    save_dir.mkdir(parents=True, exist_ok=True)

    uploaded = 0
    for file in files:
        ext = Path(file.filename).suffix.lower()
        if ext not in image_exts:
            continue
        save_path = save_dir / file.filename
        with open(save_path, "wb") as f:
            content = await file.read()
            f.write(content)
        uploaded += 1

    sync = MaterialSync(db)
    sync.sync_materials()

    return _toast_response(f"成功上传 {uploaded} 张图片", refresh=True)


@router.post("/materials/{material_id}/delete")
async def delete_material(material_id: int, db: Session = Depends(get_db)):
    sync = MaterialSync(db)
    sync.delete_material(material_id)
    return _toast_response("素材已删除", refresh=True)


@router.post("/materials/{material_id}/move")
async def move_material(
    material_id: int,
    new_tag: str = Form(...),
    db: Session = Depends(get_db),
):
    sync = MaterialSync(db)
    sync.move_material(material_id, new_tag)
    return _toast_response("素材已移动", refresh=True)


@router.post("/tags/create")
async def create_tag(
    tag_name: str = Form(...),
    db: Session = Depends(get_db),
):
    config = ConfigManager(db)
    config.add_tag(tag_name)
    return _toast_response("标签已创建", refresh=True)


@router.post("/tags/{tag_name}/delete")
async def delete_tag(tag_name: str, db: Session = Depends(get_db)):
    config = ConfigManager(db)
    config.remove_tag(tag_name)
    return _toast_response("标签已删除", refresh=True)
