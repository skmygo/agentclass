import os
import subprocess
from pathlib import Path

repo = Path("shop")
if repo.exists():
    raise SystemExit("shop 資料夾已經存在，先把它改名或刪掉再跑")
repo.mkdir()

env = {**os.environ, "GIT_AUTHOR_NAME": "demo", "GIT_AUTHOR_EMAIL": "demo@example.com",
       "GIT_COMMITTER_NAME": "demo", "GIT_COMMITTER_EMAIL": "demo@example.com"}


def git(*args: str, day: int = 1) -> None:
    stamp = f"2026-03-{day:02d}T10:00:00+08:00"
    subprocess.run(["git", *args], cwd=repo, check=True, capture_output=True,
                   env={**env, "GIT_AUTHOR_DATE": stamp, "GIT_COMMITTER_DATE": stamp})


def commit(day: int, message: str, files: dict[str, str]) -> None:
    for name, text in files.items():
        (repo / name).write_text(text, encoding="utf-8")
    git("add", "-A", day=day)
    git("commit", "-q", "-m", message, day=day)


PRICE_1 = '''def total(items):
    return sum(qty * price for qty, price in items)
'''
TEST_1 = '''import unittest

import price


class TotalTest(unittest.TestCase):
    def test_total(self):
        self.assertEqual(price.total([(2, 300), (1, 390)]), 990)


if __name__ == "__main__":
    unittest.main()
'''
DISCOUNT = '''

def discount(amount, code):
    if code == "SAVE15":
        return (amount * 85 + 50) // 100
    return amount
'''
TEST_2 = TEST_1.replace('''

if __name__''', '''
    def test_discount_rounds_to_nearest(self):
        self.assertEqual(price.discount(990, "SAVE15"), 842)

    def test_unknown_code_changes_nothing(self):
        self.assertEqual(price.discount(990, "HELLO"), 990)


if __name__''')
PRICE_4 = '''def line_total(qty, unit_price):
    return qty * unit_price


def total(items):
    return sum(line_total(qty, unit_price) for qty, unit_price in items)
''' + DISCOUNT
SHIPPING = '''

def shipping(amount):
    return 0 if amount >= 1000 else 80
'''
PRICE_6 = (PRICE_4 + SHIPPING).replace("return (amount * 85 + 50) // 100", "return amount * 85 // 100")
MEMBER = '''

def member_price(amount, level):
    rate = {"gold": 90, "silver": 95}.get(level, 100)
    return (amount * rate + 50) // 100
'''
TEST_9 = TEST_2.replace('''

if __name__''', '''
    def test_gold_member(self):
        self.assertEqual(price.member_price(1000, "gold"), 900)


if __name__''')

git("init", "-q", "-b", "main")
# 只在 shop 專案裡設好名字與 email：剛裝好、還沒設定過 Git 的電腦，
# 第 8 步 git revert 新增提交時才不會出現 Author identity unknown。
# 九次提交的作者與時間由上面的 env 決定，這個設定不會改變它們的代號。
git("config", "user.name", "demo")
git("config", "user.email", "demo@example.com")
commit(1, "第一版：算訂單總金額", {"price.py": PRICE_1, "test_price.py": TEST_1, ".gitignore": "__pycache__/\n"})
commit(2, "加上折扣碼 SAVE15（四捨五入到元）", {"price.py": PRICE_1 + DISCOUNT, "test_price.py": TEST_2})
commit(3, "補 README", {"README.md": "# shop\n\n算訂單金額的小程式。\n"})
commit(4, "整理：把單項金額搬進 line_total", {"price.py": PRICE_4})
commit(5, "加運費：滿 1000 免運", {"price.py": PRICE_4 + SHIPPING})
commit(6, "簡化折扣的算式", {"price.py": PRICE_6})
commit(7, "加會員價", {"price.py": PRICE_6 + MEMBER})
commit(8, "README 補上會員價的說明", {"README.md": "# shop\n\n算訂單金額的小程式。\n\n會員價：gold 九折、silver 九五折。\n"})
commit(9, "補會員價的測試", {"test_price.py": TEST_9})
print("建好了：shop 資料夾，9 次提交")
