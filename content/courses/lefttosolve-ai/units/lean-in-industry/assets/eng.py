import random

# 範例二：同樣的兩個函數
def safe_index(i, n):
    return i if i < n else n - 1

def buggy_index(i, n):          # 只差一個符號：< 寫成 <=
    return i if i <= n else n - 1

random.seed(2026)
ok = True
for _ in range(100_000):        # 十萬次隨機測試
    n = random.randint(1, 1_000_000)
    i = random.randint(0, 2_000_000)
    if not (buggy_index(i, n) < n):
        ok = False
        print("抓到錯誤：i =", i, "n =", n)
        break
print("有錯的版本，十萬次隨機測試都通過：", ok)

print("buggy_index(5, 5) =", buggy_index(5, 5), "（長度 5 的陣列，最大索引只有 4）")
