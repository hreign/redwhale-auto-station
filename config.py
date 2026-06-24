"""配置管理"""

import json
from pathlib import Path

from sqlalchemy.orm import Session

from models.tag import Tag
from models.task import Task


class ConfigManager:
    def __init__(self, db: Session):
        self.db = db

    def get_tags(self) -> list[str]:
        """获取所有标签"""
        tags = self.db.query(Tag).all()
        return [tag.name for tag in tags]

    def add_tag(self, name: str) -> bool:
        """添加标签并创建对应文件夹"""
        existing = self.db.query(Tag).filter(Tag.name == name).first()
        if existing:
            return False

        tag = Tag(name=name)
        self.db.add(tag)
        self.db.commit()

        images_dir = Path("materials/images") / name
        images_dir.mkdir(parents=True, exist_ok=True)

        return True

    def remove_tag(self, name: str) -> bool:
        """删除标签，将该标签下的素材移动到 images 目录"""
        from models.material import Material

        tag = self.db.query(Tag).filter(Tag.name == name).first()
        if not tag:
            return False

        tag_dir = Path("materials/images") / name
        images_dir = Path("materials/images")

        if tag_dir.exists() and tag_dir.is_dir():
            for file_path in tag_dir.iterdir():
                if file_path.is_file():
                    new_path = images_dir / file_path.name
                    file_path.rename(new_path)

            tag_dir.rmdir()

        self.db.query(Material).filter(Material.tag == name).update({"tag": None})
        self.db.delete(tag)
        self.db.commit()
        return True

    def get_or_create_task(self) -> Task:
        """获取或创建发布设置"""
        task = self.db.query(Task).first()
        if not task:
            task = Task(
                time_rules=json.dumps([{"start_time": "08:00", "end_time": "09:00", "count": 1}]),
                tag_rules="[]",
                min_images=1,
                max_images=9,
                enabled=True,
            )
            self.db.add(task)
            self.db.commit()
            self.db.refresh(task)
        return task

    def update_task(self, task_data: dict) -> Task:
        """更新发布设置"""
        task = self.get_or_create_task()

        for key, value in task_data.items():
            if key in ("tag_rules", "time_rules"):
                setattr(task, key, json.dumps(value))
            else:
                setattr(task, key, value)

        self.db.commit()
        self.db.refresh(task)
        return task
