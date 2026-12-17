import random

# 和 eng.py 同一個種子、同樣的抽法：重現那十萬組 (i, n)
random.seed(2026)
hits = 0
for _ in range(100_000):
    n = random.randint(1, 1_000_000)
    i = random.randint(0, 2_000_000)
    if i == n:                  # 只有 i 剛好等於 n，有錯的版本才會越界
        hits += 1
print("十萬組 (i, n) 裡，i 剛好等於 n 的有：", hits, "組")
