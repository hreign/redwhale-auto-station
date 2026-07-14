"""素材模型"""

from datetime import datetime
from pathlib import Path

from sqlalchemy import Column, DateTime, Integer, String

from database import Base


class Material(Base):
    __tablename__ = "materials"

    id = Column(Integer, primary_key=True, autoincrement=True)
    path = Column(String(500), nullable=False, unique=True)
    tag = Column(String(100), nullable=True)
    created_at = Column(DateTime, default=datetime.now)

    def __repr__(self):
        return f"<Material(id={self.id}, path='{self.path}')>"

    def to_dict(self):
        posix_path = Path(self.path).as_posix()
        # 移除 materials/images/ 前缀，构建预览 URL
        prefix = "materials/images/"
        relative = posix_path
        if relative.startswith(prefix):
            relative = relative[len(prefix):]
        preview_url = f"/files/images/{relative}"

        return {
            "id": self.id,
            "path": self.path,
            "filename": Path(self.path).name,
            "preview_url": preview_url,
            "tag": self.tag,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
