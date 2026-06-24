"""文章管理路由"""

import csv
import io
import json
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile
from fastapi.responses import HTMLResponse, Response
from fastapi.templating import Jinja2Templates
from sqlalchemy.orm import Session

from database import get_db
from models.article import Article

router = APIRouter()
templates = Jinja2Templates(directory="templates")


@router.get("/articles", response_class=HTMLResponse)
async def article_list(
    request: Request,
    page: int = 1,
    db: Session = Depends(get_db),
):
    """文章列表页面"""
    query = db.query(Article).order_by(Article.id.asc())
    total = query.count()
    per_page = 20
    articles = query.offset((page - 1) * per_page).limit(per_page).all()
    total_pages = (total + per_page - 1) // per_page

    return templates.TemplateResponse(
        request,
        "articles.html",
        {
            "articles": articles,
            "total": total,
            "page": page,
            "total_pages": total_pages,
        },
    )


@router.post("/articles/create")
async def create_article(
    request: Request,
    title: str = Form(...),
    content: str = Form(""),
    is_original: bool = Form(True),
    db: Session = Depends(get_db),
):
    """创建文章"""
    article = Article(
        title=title,
        content=content,
        is_original=is_original,
    )
    db.add(article)
    db.commit()

    trigger = {"showToast": ["文章已创建", "success"]}
    return Response(status_code=200, headers={"HX-Refresh": "true", "HX-Trigger": json.dumps(trigger)})


@router.post("/articles/{article_id}/update")
async def update_article(
    article_id: int,
    title: str = Form(...),
    content: str = Form(""),
    is_original: bool = Form(True),
    db: Session = Depends(get_db),
):
    """更新文章"""
    article = db.query(Article).filter(Article.id == article_id).first()
    if not article:
        return Response(status_code=404)

    article.title = title
    article.content = content
    article.is_original = is_original
    db.commit()

    trigger = {"showToast": ["文章已更新", "success"]}
    return Response(status_code=200, headers={"HX-Trigger": json.dumps(trigger)})


@router.post("/articles/{article_id}/delete")
async def delete_article(article_id: int, db: Session = Depends(get_db)):
    """删除文章"""
    article = db.query(Article).filter(Article.id == article_id).first()
    if not article:
        return Response(status_code=404)

    db.delete(article)
    db.commit()

    trigger = {"showToast": ["文章已删除", "success"]}
    return Response(status_code=200, headers={"HX-Refresh": "true", "HX-Trigger": json.dumps(trigger)})


@router.post("/articles/import")
async def import_articles(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    """从 CSV/Excel 导入文章"""
    content = await file.read()
    filename = file.filename or ""
    ext = Path(filename).suffix.lower()

    if ext in (".xls", ".xlsx"):
        rows = _parse_excel(content)
    else:
        rows = _parse_csv(content)

    success_count = 0
    failed_rows = []
    row_num = 0

    for row in rows:
        row_num += 1
        title = (row.get("标题") or row.get("title") or "").strip()
        body = (row.get("内容") or row.get("content") or "").strip()

        if not title or not body:
            failed_rows.append(row_num)
            continue

        is_original_str = (row.get("是否原创") or row.get("is_original") or "是").strip()
        is_original = is_original_str in ("是", "true", "1", "True")

        article = Article(title=title, content=body, is_original=is_original)
        db.add(article)
        success_count += 1

    db.commit()

    if failed_rows:
        failed_str = "、".join(str(r) for r in failed_rows)
        message = f"导入完成：成功 {success_count} 条，失败 {len(failed_rows)} 条（第 {failed_str} 行）"
    else:
        message = f"导入完成：成功 {success_count} 条"

    trigger = {"showToast": [message, "success" if success_count > 0 else "error"]}
    return Response(status_code=200, headers={"HX-Refresh": "true", "HX-Trigger": json.dumps(trigger)})


def _parse_csv(content: bytes) -> list[dict]:
    """解析 CSV 文件"""
    text = content.decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(text))
    return list(reader)


def _parse_excel(content: bytes) -> list[dict]:
    """解析 Excel 文件（xls/xlsx）"""
    from openpyxl import load_workbook

    wb = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
    ws = wb.active
    rows = list(ws.iter_rows(values_only=True))
    wb.close()

    if not rows:
        return []

    headers = [str(h).strip() if h else "" for h in rows[0]]
    result = []
    for row in rows[1:]:
        row_dict = {}
        for i, val in enumerate(row):
            if i < len(headers) and headers[i]:
                row_dict[headers[i]] = str(val).strip() if val is not None else ""
        result.append(row_dict)
    return result
