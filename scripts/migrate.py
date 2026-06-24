"""数据库迁移脚本：适配新的 schema"""

import json
import sqlite3
from pathlib import Path

DATA_DIR = Path(__file__).parent.parent / "data"
DB_PATH = DATA_DIR / "app.db"


def migrate():
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()

    print("开始数据库迁移...")

    # 1. 备份旧 tasks 数据
    cursor.execute("PRAGMA table_info(tasks)")
    columns = [row["name"] for row in cursor.fetchall()]
    has_old_cols = "start_time" in columns

    # 2. 迁移 tasks 表：添加 time_rules, 移除旧列
    if has_old_cols:
        print("迁移 tasks 表...")
        cursor.execute("SELECT * FROM tasks")
        rows = cursor.fetchall()

        # 创建新表
        cursor.executescript("""
            CREATE TABLE tasks_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                time_rules TEXT,
                tag_rules TEXT,
                min_images INTEGER DEFAULT 1,
                max_images INTEGER DEFAULT 9,
                enabled BOOLEAN DEFAULT 1,
                created_at DATETIME,
                updated_at DATETIME
            );
        """)

        for row in rows:
            time_rules = json.dumps([{
                "start_time": row["start_time"],
                "end_time": row["end_time"],
                "count": row["article_count"],
            }])

            cursor.execute(
                """INSERT INTO tasks_new (id, time_rules, tag_rules, min_images, max_images, enabled, created_at, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    row["id"],
                    time_rules,
                    row["tag_rules"],
                    row["min_images"],
                    row["max_images"],
                    row["enabled"],
                    row["created_at"],
                    row["updated_at"],
                ),
            )

        cursor.execute("DROP TABLE tasks")
        cursor.execute("ALTER TABLE tasks_new RENAME TO tasks")
        print("tasks 表迁移完成")
    else:
        print("tasks 表已是最新结构，跳过")

    # 3. 创建 articles 表
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS articles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title VARCHAR(200) NOT NULL,
            content TEXT NOT NULL DEFAULT '',
            is_original BOOLEAN DEFAULT 1,
            created_at DATETIME,
            updated_at DATETIME
        )
    """)
    print("articles 表已就绪")

    # 4. 创建 article_materials 表
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS article_materials (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            article_id INTEGER NOT NULL,
            material_id INTEGER NOT NULL,
            created_at DATETIME
        )
    """)
    print("article_materials 表已就绪")

    # 5. 给 publish_logs 加 article_id 列
    cursor.execute("PRAGMA table_info(publish_logs)")
    log_cols = [row["name"] for row in cursor.fetchall()]
    if "article_id" not in log_cols:
        cursor.execute("ALTER TABLE publish_logs ADD COLUMN article_id INTEGER")
        print("publish_logs 添加 article_id 列")
    else:
        print("publish_logs 已有 article_id 列，跳过")

    # 6. 从 materials 删除 used 列
    cursor.execute("PRAGMA table_info(materials)")
    mat_cols = [row["name"] for row in cursor.fetchall()]

    if "used" in mat_cols:
        print("迁移 materials 表（移除 used 列、删除文本记录）...")
        cursor.execute("SELECT * FROM materials")
        rows = cursor.fetchall()

        cursor.executescript("""
            CREATE TABLE materials_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                path VARCHAR(500) NOT NULL UNIQUE,
                tag VARCHAR(100),
                created_at DATETIME
            );
        """)

        for row in rows:
            if row["type"] == "text":
                continue  # 跳过文本素材
            cursor.execute(
                """INSERT INTO materials_new (id, path, tag, created_at)
                   VALUES (?, ?, ?, ?)""",
                (row["id"], row["path"], row["tag"], row["created_at"]),
            )

        cursor.execute("DROP TABLE materials")
        cursor.execute("ALTER TABLE materials_new RENAME TO materials")
        print("materials 表迁移完成，已删除 used 列和文本记录")
    else:
        print("materials 表已是最新结构，跳过")

    conn.commit()
    conn.close()
    print("数据库迁移完成!")


if __name__ == "__main__":
    migrate()
