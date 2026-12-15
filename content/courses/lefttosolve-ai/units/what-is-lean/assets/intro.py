def double(n):
    return n + n

print(double(3))
print(double(100))

assert double(3) == 6          # 檢查一個
print("double(3) == 6 檢查通過")

ok = all(double(n) == 2 * n for n in range(1_000_000))   # 抽查一百萬個
print("一百萬個都對：", ok)

assert double(3) == 7          # 說錯了
