"""发布执行服务"""

import asyncio
import json
import random
import shutil
import sys
from datetime import datetime, timedelta
from pathlib import Path

from sqlalchemy.orm import Session

from models.article import Article, ArticleMaterial
from models.material import Material
from models.publish_log import PublishLog
from models.task import Task
from services.utils import get_total_article_count

BASE_DIR = Path(__file__).parent.parent


class Publisher:
    def __init__(self, db: Session):
        self.db = db
        self.base_dir = BASE_DIR
        self.tasks_dir = BASE_DIR / "tasks"
        self.tasks_dir.mkdir(parents=True, exist_ok=True)
        self.is_running = False
        self.current_task_id = None

    async def execute_task(self, task_id: int) -> dict:
        """执行发布任务"""
        task = self.db.query(Task).filter(Task.id == task_id).first()
        if not task:
            return {"success": False, "error": "任务不存在"}

        self.is_running = True
        self.current_task_id = task_id

        try:
            total_count = get_total_article_count(task)
            if total_count == 0:
                return {"success": False, "error": "未配置时间规则"}

            # 计算今日剩余可发布数量
            from datetime import date
            today_start = datetime.combine(date.today(), datetime.min.time())
            today_logs = self.db.query(PublishLog).filter(
                PublishLog.task_id == task.id,
                PublishLog.created_at >= today_start,
            ).count()

            remaining = total_count - today_logs
            if remaining <= 0:
                return {"success": True, "results": [], "message": "今日配额已用完"}

            # 按比例分配剩余配额到各规则
            time_rules = json.loads(task.time_rules) if task.time_rules else []
            rule_counts = [rule["count"] for rule in time_rules]

            if remaining < total_count:
                allocated = [0] * len(rule_counts)
                for _ in range(remaining):
                    best_idx = max(
                        range(len(rule_counts)),
                        key=lambda i: (
                            (rule_counts[i] - allocated[i]) / rule_counts[i]
                            if rule_counts[i] > 0 else -1
                        ),
                    )
                    allocated[best_idx] += 1
            else:
                allocated = rule_counts[:]

            # 生成并排序所有时间点
            all_times = []
            for idx, rule in enumerate(time_rules):
                rule_count = allocated[idx]
                if rule_count == 0:
                    continue
                rule_times = self._generate_publish_times(
                    rule["start_time"], rule["end_time"], rule_count
                )
                all_times.extend(rule_times)

            all_times.sort()

            results = []
            for i, publish_time in enumerate(all_times):
                await self._wait_until(publish_time)

                result = await self._publish_single_article(task, i + 1)
                results.append(result)

                if i < len(all_times) - 1:
                    await asyncio.sleep(180)

            return {"success": True, "results": results}

        except Exception as e:
            return {"success": False, "error": str(e)}
        finally:
            self.is_running = False
            self.current_task_id = None

    def _generate_publish_times(self, start_time: str, end_time: str, count: int) -> list[datetime]:
        """生成发布时间点"""
        today = datetime.now().strftime("%Y-%m-%d")
        start = datetime.strptime(f"{today} {start_time}", "%Y-%m-%d %H:%M")
        end = datetime.strptime(f"{today} {end_time}", "%Y-%m-%d %H:%M")

        window_minutes = int((end - start).total_seconds() / 60)

        if count == 1:
            return [start + timedelta(minutes=random.randint(0, window_minutes))]

        times = []
        min_interval = 3
        available_points = window_minutes // min_interval
        if count > available_points:
            count = available_points

        selected_points = random.sample(range(available_points), count)
        selected_points.sort()

        for point in selected_points:
            minutes = point * min_interval
            times.append(start + timedelta(minutes=minutes))

        return times

    async def _wait_until(self, target_time: datetime):
        """等待到指定时间"""
        while datetime.now() < target_time:
            wait_seconds = (target_time - datetime.now()).total_seconds()
            if wait_seconds > 60:
                await asyncio.sleep(60)
            else:
                await asyncio.sleep(wait_seconds)
                break

    def _get_used_material_ids_last_n(self, n: int = 3) -> set[int]:
        """获取最近 N 篇文章使用的图片 ID 集合"""
        recent_logs = self.db.query(PublishLog).filter(
            PublishLog.article_id.isnot(None),
            PublishLog.status == "success",
        ).order_by(PublishLog.created_at.desc()).limit(n).all()

        article_ids = [log.article_id for log in recent_logs if log.article_id]
        if not article_ids:
            return set()

        used = self.db.query(ArticleMaterial.material_id).filter(
            ArticleMaterial.article_id.in_(article_ids)
        ).all()
        return {row[0] for row in used}

    def _pick_image(self, tag: str | None, exclude_ids: set[int]) -> Material | None:
        """从指定标签中选一张未被最近 N 篇使用的图片"""
        query = self.db.query(Material)
        if exclude_ids:
            query = query.filter(~Material.id.in_(list(exclude_ids)))
        if tag:
            query = query.filter(Material.tag == tag)
        available = query.all()
        return random.choice(available) if available else None

    async def _publish_single_article(self, task: Task, article_num: int) -> dict:
        """发布单篇文章"""
        task_dir = self.tasks_dir / f"{task.id}_{article_num}"
        task_dir.mkdir(parents=True, exist_ok=True)

        try:
            # 先选文章（按顺序选择最早创建的未发布文章）
            used_article_ids = [
                r[0] for r in self.db.query(PublishLog.article_id).filter(
                    PublishLog.task_id == task.id,
                    PublishLog.article_id.isnot(None),
                ).all() if r[0]
            ]
            article_query = self.db.query(Article).order_by(Article.created_at.asc())
            if used_article_ids:
                article_query = article_query.filter(~Article.id.in_(used_article_ids))
            article = article_query.first()

            if not article:
                return {"success": False, "error": "无可用文章"}

            # 选图片
            exclude_ids = self._get_used_material_ids_last_n(3)
            min_img = task.min_images or 1
            max_img = task.max_images or 9
            tag_rules = json.loads(task.tag_rules) if task.tag_rules else []

            selected_images = []
            selected_ids = set(exclude_ids)

            # 按标签规则选
            for rule in tag_rules:
                tag = rule.get("tag")
                op = rule.get("operator", ">=")
                count = rule.get("count", 1)

                img_query = self.db.query(Material).filter(Material.tag == tag)
                if selected_ids:
                    img_query = img_query.filter(~Material.id.in_(list(selected_ids)))
                available = img_query.all()

                if op == "=" and len(available) < count:
                    return {"success": False, "error": f"标签 {tag} 图片不足"}
                if op == ">" and len(available) <= count:
                    return {"success": False, "error": f"标签 {tag} 图片不足"}
                if op == ">=" and len(available) < count:
                    return {"success": False, "error": f"标签 {tag} 图片不足"}

                take = min(count, len(available))
                chosen = random.sample(available, take)
                selected_images.extend(chosen)
                selected_ids.update(m.id for m in chosen)

            # 从所有图片补充
            total = len(selected_images)
            if total < min_img:
                extra_query = self.db.query(Material)
                if selected_ids:
                    extra_query = extra_query.filter(~Material.id.in_(list(selected_ids)))
                extra = extra_query.all()
                need = min(min_img - total, len(extra))
                if need > 0:
                    selected_images.extend(random.sample(extra, need))
                    selected_ids.update(m.id for m in selected_images[-need:])

            if len(selected_images) > max_img:
                selected_images = random.sample(selected_images, max_img)

            if not tag_rules and not selected_images:
                all_img = self.db.query(Material).all()
                if len(all_img) < min_img:
                    return {"success": False, "error": "图片不足"}
                selected_images = random.sample(all_img, min(min_img, len(all_img)))

            if not selected_images:
                return {"success": False, "error": "无可用图片"}

            # 复制图片
            image_paths = []
            for img in selected_images:
                src = Path(img.path)
                dest = task_dir / src.name
                shutil.copy2(str(src), dest)
                image_paths.append(str(dest))

            # 调用发布脚本
            result = await self._call_publish_script(
                title=article.title,
                content=article.content,
                image_paths=image_paths,
                is_original=article.is_original,
            )

            # 记录日志
            log = PublishLog(
                task_id=task.id,
                article_id=article.id,
                status="success" if result.get("success") else "failed",
                message=result.get("message", ""),
            )
            self.db.add(log)

            # 记录图片使用
            for img in selected_images:
                am = ArticleMaterial(
                    article_id=article.id,
                    material_id=img.id,
                )
                self.db.add(am)

            self.db.commit()
            return result

        except Exception as e:
            log = PublishLog(
                task_id=task.id,
                status="failed",
                message=str(e),
            )
            self.db.add(log)
            self.db.commit()
            return {"success": False, "error": str(e)}

        finally:
            if task_dir.exists():
                shutil.rmtree(task_dir)

    async def _call_publish_script(self, title: str, content: str,
                                    image_paths: list[str], is_original: bool) -> dict:
        """调用发布脚本 - 将内容写入临时文件后执行"""
        # 写入临时内容文件
        tmp = self.base_dir / "tasks" / f"_content_{datetime.now().timestamp()}.txt"
        tmp.parent.mkdir(parents=True, exist_ok=True)
        tmp.write_text(f"{title}\n{content}", encoding="utf-8")

        try:
            cli_path = self.base_dir / "scripts" / "cli.py"
            cmd = [
                sys.executable, str(cli_path), "publish",
                "--title", title,
                "--content-file", str(tmp),
                "--images",
            ]
            cmd.extend(image_paths)

            if is_original:
                cmd.append("--original")

            process = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
                cwd=str(self.base_dir),
            )

            try:
                stdout, stderr = await asyncio.wait_for(
                    process.communicate(), timeout=120.0
                )
            except TimeoutError:
                process.kill()
                return {"success": False, "error": "执行超时"}

            exit_code = process.returncode
            stdout_text = stdout.decode("utf-8").strip()

            if exit_code == 0:
                try:
                    result = json.loads(stdout_text)
                    if result.get("success"):
                        return {"success": True, "message": result.get("status", "发布成功")}
                except json.JSONDecodeError:
                    pass

            stderr_text = stderr.decode("utf-8").strip()
            return {"success": False, "message": stderr_text or stdout_text}

        except Exception as e:
            return {"success": False, "error": str(e)}
        finally:
            if tmp.exists():
                tmp.unlink()
