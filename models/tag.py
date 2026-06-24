"""标签模型"""

from datetime import datetime

from sqlalchemy import Column, DateTime, Integer, String

from database import Base


class Tag(Base):
    __tablename__ = "tags"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(100), unique=True, nullable=False)
    created_at = Column(DateTime, default=datetime.now)

    def __repr__(self):
        return f"<Tag(id={self.id}, name='{self.name}')>"
