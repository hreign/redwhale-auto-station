"""发布日志模型"""

from datetime import datetime

from sqlalchemy import Column, DateTime, Integer, String, Text

from database import Base


class PublishLog(Base):
    __tablename__ = "publish_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    task_id = Column(Integer, nullable=False)
    article_id = Column(Integer, nullable=True)
    status = Column(String(20), nullable=False)  # success, failed, timeout
    message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.now)

    def __repr__(self):
        return f"<PublishLog(id={self.id}, task_id={self.task_id}, status='{self.status}')>"

    def to_dict(self):
        return {
            "id": self.id,
            "task_id": self.task_id,
            "article_id": self.article_id,
            "status": self.status,
            "message": self.message,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
