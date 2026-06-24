"""素材模型"""

from datetime import datetime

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
        return {
            "id": self.id,
            "path": self.path,
            "tag": self.tag,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
