import sqlite3

SQL = {
    "q1": "SELECT COUNT(*) FROM orders",
    "q2": "SELECT customer FROM orders GROUP BY customer ORDER BY COUNT(*) DESC LIMIT 1",
    "q3": "SELECT MAX(amount) FROM orders",
    "q4": "SELECT SUM(kg) FROM orders WHERE customer = '山腳麵包店'",
    "q5": "SELECT SUM(amount) FROM orders WHERE day BETWEEN '2025-04-01' AND '2026-03-31' AND status = 'paid'",
    "q6": "SELECT COUNT(*) FROM orders WHERE day BETWEEN '2025-04-01' AND '2026-03-31' AND status = 'paid'",
}


def answer(case_id: str) -> str:
    value = sqlite3.connect("coffee.db").execute(SQL[case_id]).fetchone()[0]
    if case_id in ("q3", "q5"):
        return f"{value:,} 元"
    return str(value)
