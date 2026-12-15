# A261307：a(1)=1，a(n+1) = |a(n) − gcd(a(n), 7n+6)|
# 用法：python3 a261307.py terms 12       印出前 12 步怎麼算
#       python3 a261307.py zeros 100000   列出 n ≤ 100000 裡所有 a(n)=0
import sys
from math import gcd


def is_prime(m):
    if m < 2:
        return False
    d = 2
    while d * d <= m:
        if m % d == 0:
            return False
        d += 1
    return True


mode, N = sys.argv[1], int(sys.argv[2])
a = 1                                   # a(1) = 1
bad = 0                                 # n>2 的零點裡，7n+6 不是質數的個數
for n in range(1, N + 1):
    g = gcd(a, 7 * n + 6)
    if mode == "terms":
        print(f"n={n:<3} a(n)={a:<3} 7n+6={7 * n + 6:<3} gcd={g:<3} → a(n+1)={abs(a - g)}")
    elif a == 0:
        p = 7 * n + 6
        ok = is_prime(p)
        bad += n > 2 and not ok
        note = "（n≤2，猜想不管這個）" if n <= 2 else ""
        print(f"n={n:<6} a(n)=0  7n+6={p:<7} {'質數' if ok else '不是質數'}{note}")
    a = abs(a - g)
if mode == "zeros":
    print(f"n ≤ {N}：n>2 的零點裡，7n+6 不是質數的有 {bad} 個")
