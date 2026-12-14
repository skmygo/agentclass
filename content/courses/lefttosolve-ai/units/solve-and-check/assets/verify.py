"""驗證兩個 10 階方陣是不是一對正交拉丁方：列、行、配對三項檢查，失敗時指出是哪幾格。"""
import argparse, json

p = argparse.ArgumentParser()
p.add_argument("file", help="有 L、M 兩個方陣的 JSON 檔")
p.add_argument("--set", nargs=4, metavar=("方陣", "列", "行", "值"), help="先把某一格改掉再檢查（列、行從 0 起算）")
p.add_argument("--swap-rows", nargs=2, type=int, metavar=("列a", "列b"), help="先把 M 的兩列對調再檢查")
a = p.parse_args()
sq = json.load(open(a.file))
L, M = sq["L"], sq["M"]
N = len(L)
if a.set:
    name, r, c, v = a.set[0], int(a.set[1]), int(a.set[2]), int(a.set[3])
    T = sq[name]
    print(f"改一格：{name}[{r}][{c}] 從 {T[r][c]} 改成 {v}")
    T[r][c] = v
if a.swap_rows:
    x, y = a.swap_rows
    print(f"對調 M 的第 {x} 列與第 {y} 列")
    M[x], M[y] = M[y], M[x]

def latin(name, T):
    bad = []
    for r in range(N):
        for v in range(N):
            cs = [c for c in range(N) if T[r][c] == v]
            if len(cs) > 1:
                bad.append(f"  第 {r} 列：{v} 出現在第 {', '.join(map(str, cs))} 行")
    for c in range(N):
        for v in range(N):
            rs = [r for r in range(N) if T[r][c] == v]
            if len(rs) > 1:
                bad.append(f"  第 {c} 行：{v} 出現在第 {', '.join(map(str, rs))} 列")
    print(f"{name} 是拉丁方嗎？" + ("是（每列、每行 0–9 各一次）" if not bad else "不是 ✗"))
    for b in bad:
        print(b)
    return not bad

okL, okM = latin("L", L), latin("M", M)
seen = {}
for r in range(N):
    for c in range(N):
        seen.setdefault((L[r][c], M[r][c]), []).append((r, c))
dups = {k: v for k, v in seen.items() if len(v) > 1}
print(f"(L, M) 配對：100 格裡有 {len(seen)} 種不同的配對 " + ("✓" if len(seen) == N * N else "✗"))
for k, v in list(dups.items())[:5]:
    print(f"  配對 {k} 重複出現在 {v}")
if len(dups) > 5:
    print(f"  …另外還有 {len(dups) - 5} 種配對重複")
print("結論：" + ("L、M 是一對正交拉丁方" if okL and okM and not dups else "不是一對正交拉丁方"))
