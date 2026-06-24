"""通用工具函数"""

import json

from models.task import Task


def get_total_article_count(task: Task) -> int:
    """获取时间规则中的总文章数"""
    time_rules = json.loads(task.time_rules) if task.time_rules else []
    return sum(rule.get("count", 0) for rule in time_rules)
