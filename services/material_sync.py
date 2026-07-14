"""素材同步服务"""

from pathlib import Path

from sqlalchemy.orm import Session

from models.material import Material
from models.tag import Tag


class MaterialSync:
    def __init__(self, db: Session):
        self.db = db
        self.images_dir = Path("materials/images")

    def sync_materials(self) -> dict:
        """同步素材目录到数据库"""
        self.images_dir.mkdir(parents=True, exist_ok=True)

        image_files = self._scan_images()
        self._sync_to_db(image_files)
        self._mark_missing_files()
        self._sync_tags_from_directories()

        return {"images": len(image_files)}

    def _scan_images(self) -> list[dict]:
        """扫描图片目录"""
        image_files = []
        supported_formats = {".jpg", ".jpeg", ".png", ".gif", ".bmp", ".webp"}

        for tag_dir in self.images_dir.iterdir():
            if tag_dir.is_dir():
                tag_name = tag_dir.name
                for file_path in tag_dir.iterdir():
                    if file_path.is_file() and file_path.suffix.lower() in supported_formats:
                        image_files.append({
                            "path": file_path.as_posix(),
                            "tag": tag_name,
                        })

        for file_path in self.images_dir.iterdir():
            if file_path.is_file() and file_path.suffix.lower() in supported_formats:
                image_files.append({
                    "path": file_path.as_posix(),
                    "tag": None,
                })

        return image_files

    def _sync_to_db(self, files: list[dict]):
        """同步文件列表到数据库"""
        for file_info in files:
            file_path = file_info["path"]
            tag = file_info.get("tag")

            existing = self.db.query(Material).filter(Material.path == file_path).first()
            # 兼容已有数据库中的反斜杠路径
            if not existing:
                existing = self.db.query(Material).filter(
                    Material.path == file_path.replace("/", "\\")
                ).first()
            if existing:
                if existing.tag != tag:
                    existing.tag = tag
                # 如果旧路径是反斜杠格式，更新为正斜杠
                if existing.path != file_path:
                    existing.path = file_path
            else:
                material = Material(path=file_path, tag=tag)
                self.db.add(material)

        self.db.commit()

    def _mark_missing_files(self):
        """删除数据库中已不存在的文件记录"""
        materials = self.db.query(Material).all()
        for material in materials:
            if not Path(material.path).exists():
                self.db.delete(material)
        self.db.commit()

    def _sync_tags_from_directories(self):
        """从目录自动发现标签"""
        if not self.images_dir.exists():
            return

        for item in self.images_dir.iterdir():
            if item.is_dir():
                tag_name = item.name
                existing = self.db.query(Tag).filter(Tag.name == tag_name).first()
                if not existing:
                    tag = Tag(name=tag_name)
                    self.db.add(tag)

        self.db.commit()

    def get_materials(self, tag: str | None = None, page: int = 1,
                      per_page: int = 20) -> dict:
        """获取图片列表"""
        query = self.db.query(Material)

        if tag:
            query = query.filter(Material.tag == tag)

        total = query.count()
        materials = query.order_by(Material.created_at.desc()).offset(
            (page - 1) * per_page
        ).limit(per_page).all()

        return {
            "materials": [m.to_dict() for m in materials],
            "total": total,
            "page": page,
            "per_page": per_page,
            "total_pages": (total + per_page - 1) // per_page,
        }

    def get_material_stats(self) -> dict:
        """获取图片统计"""
        total_images = self.db.query(Material).count()

        return {
            "total_images": total_images,
        }

    def delete_material(self, material_id: int) -> bool:
        """删除素材"""
        material = self.db.query(Material).filter(Material.id == material_id).first()
        if not material:
            return False

        if Path(material.path).exists():
            Path(material.path).unlink()

        self.db.delete(material)
        self.db.commit()
        return True

    def move_material(self, material_id: int, new_tag: str) -> bool:
        """移动素材到新标签文件夹"""
        material = self.db.query(Material).filter(Material.id == material_id).first()
        if not material:
            return False

        new_dir = self.images_dir / new_tag
        new_dir.mkdir(parents=True, exist_ok=True)

        old_path = Path(material.path)
        new_path = new_dir / old_path.name

        if old_path.exists():
            old_path.rename(new_path)
            material.path = new_path.as_posix()
            material.tag = new_tag
            self.db.commit()
            return True

        return False
