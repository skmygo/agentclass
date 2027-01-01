import sqlite3

for row in sqlite3.connect("coffee.db").execute("SELECT day, customer, kg, amount, status FROM orders"):
    print("  ".join(str(x) for x in row))
