# 抽查 OEIS A004642 的猜想：n 大於 15 時，2 的 n 次方寫成三進位一定有某一位是 0。
def base3(x):
    digits = ""
    while x > 0:
        digits = str(x % 3) + digits
        x //= 3
    return digits or "0"

for n in (4, 15, 16):
    print(f"2^{n} = {2**n}，三進位 {base3(2**n)}")

no_zero = [n for n in range(3000) if "0" not in base3(2**n)]
print("n < 3000 裡，三進位沒有 0 的 n：", no_zero)
