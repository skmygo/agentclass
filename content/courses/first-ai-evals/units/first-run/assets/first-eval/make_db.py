import sqlite3

db = sqlite3.connect("coffee.db")
db.executescript("""
DROP TABLE IF EXISTS orders;
CREATE TABLE orders (id INTEGER PRIMARY KEY, day TEXT, customer TEXT, kg INTEGER, amount INTEGER, status TEXT);
""")
rows = [
    ("2025-02-10", "日出咖啡館", 20, 18000, "paid"),
    ("2025-03-28", "巷口早午餐", 10, 9000, "paid"),
    ("2025-04-02", "日出咖啡館", 30, 27000, "paid"),
    ("2025-06-15", "山腳麵包店", 15, 13500, "paid"),
    ("2025-09-01", "巷口早午餐", 25, 22500, "refunded"),
    ("2025-11-20", "日出咖啡館", 40, 36000, "paid"),
    ("2026-01-08", "山腳麵包店", 12, 10800, "paid"),
    ("2026-03-30", "巷口早午餐", 18, 16200, "paid"),
    ("2026-04-05", "日出咖啡館", 22, 19800, "paid"),
]
db.executemany("INSERT INTO orders (day, customer, kg, amount, status) VALUES (?, ?, ?, ?, ?)", rows)
db.commit()
print(f"寫入 {len(rows)} 筆訂單")
