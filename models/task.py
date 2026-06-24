"""任务模型"""

from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, Integer, String, Text

from database import Base


class Task(Base):
    __tablename__ = "tasks"

    id = Column(Integer, primary_key=True, autoincrement=True)
    time_rules = Column(Text, nullable=True)
    tag_rules = Column(Text, nullable=True)
    min_images = Column(Integer, default=1)
    max_images = Column(Integer, default=9)
    enabled = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.now)
    updated_at = Column(DateTime, default=datetime.now, onupdate=datetime.now)

    def __repr__(self):
        return f"<Task(id={self.id})>"

    def to_dict(self):
        import json
        return {
            "id": self.id,
            "time_rules": json.loads(self.time_rules) if self.time_rules else [],
            "tag_rules": json.loads(self.tag_rules) if self.tag_rules else [],
            "min_images": self.min_images,
            "max_images": self.max_images,
            "enabled": self.enabled,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
