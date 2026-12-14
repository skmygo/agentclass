"""找兩個正交的 10 階拉丁方：隨機拉丁方 L → 列出 L 的所有截線 → 精確覆蓋挑 10 條互不相交的截線，第 k 條填 k 就是 M。"""
import json, random, sys, time

N = 10

def random_latin(rng):
    """一列一列填：每一列是一個「每一行都還沒用過這個數字」的隨機排列（二分圖的隨機完美配對）。"""
    rows, col_used = [], [set() for _ in range(N)]
    for _ in range(N):
        while True:
            row, ok = [None] * N, True
            used = set()
            for c in rng.sample(range(N), N):
                choices = [v for v in range(N) if v not in col_used[c] and v not in used]
                if not choices:
                    ok = False
                    break
                row[c] = rng.choice(choices)
                used.add(row[c])
            if ok:
                break
        for c, v in enumerate(row):
            col_used[c].add(v)
        rows.append(row)
    return rows

def transversals(L):
    """截線：每一列、每一行、每個數字各取一格，共 10 格。用深度優先搜尋全部列出來。"""
    out = []
    def go(r, cols, syms, cells):
        if r == N:
            out.append(tuple(cells))
            return
        for c in range(N):
            if c not in cols and L[r][c] not in syms:
                cols.add(c); syms.add(L[r][c]); cells.append((r, c))
                go(r + 1, cols, syms, cells)
                cols.discard(c); syms.discard(L[r][c]); cells.pop()
    go(0, set(), set(), [])
    return out

def exact_cover(ts, limit):
    """從截線裡挑 10 條，讓 100 格每格剛好被蓋一次（Knuth 的 Algorithm X，最多試 limit 個節點）。"""
    by_cell = {(r, c): [] for r in range(N) for c in range(N)}
    for i, t in enumerate(ts):
        for cell in t:
            by_cell[cell].append(i)
    chosen, covered, nodes = [], set(), 0
    def go():
        nonlocal nodes
        if len(covered) == N * N:
            return True
        nodes += 1
        if nodes > limit:
            return False
        open_cells = [cell for cell in by_cell if cell not in covered]
        cell = min(open_cells, key=lambda x: sum(1 for i in by_cell[x] if covered.isdisjoint(ts[i])))
        for i in by_cell[cell]:
            if covered.isdisjoint(ts[i]):
                chosen.append(i); covered.update(ts[i])
                if go():
                    return True
                chosen.pop(); covered.difference_update(ts[i])
        return False
    return (chosen if go() else None), nodes

def main():
    seed = int(sys.argv[1]) if len(sys.argv) > 1 else None
    rng = random.Random(seed)
    start = time.time()
    for attempt in range(1, 1000):
        L = random_latin(rng)
        ts = transversals(L)
        picked, nodes = exact_cover(ts, limit=20000)
        status = "找到 10 條不相交的截線" if picked else "找不到，換下一個"
        print(f"第 {attempt} 個隨機拉丁方：{len(ts)} 條截線，搜尋 {nodes} 個節點 → {status}（累計 {time.time() - start:.1f} 秒）", flush=True)
        if picked:
            M = [[None] * N for _ in range(N)]
            for k, i in enumerate(picked):
                for r, c in ts[i]:
                    M[r][c] = k
            print("L =", L)
            print("M =", M)
            json.dump({"L": L, "M": M}, open("found.json", "w"))
            print("已存到 found.json")
            return

main()
