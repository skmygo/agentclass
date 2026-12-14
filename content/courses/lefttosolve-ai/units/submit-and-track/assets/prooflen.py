"""「更短證明」長度計算：去掉 Lean 註解（-- 到行尾、/- … -/）與所有空白後數字元，再比較 5% 與 20 字元兩道門檻。
本課自製的示範；官方以 tools/oma.sh check 的判斷為準。"""
import argparse, re

def strip_comments(src):
    out, i, depth = [], 0, 0
    while i < len(src):
        if src.startswith("/-", i):
            depth += 1; i += 2; continue
        if depth and src.startswith("-/", i):
            depth -= 1; i += 2; continue
        if depth:
            i += 1; continue
        if src.startswith("--", i):
            j = src.find("\n", i)
            i = len(src) if j < 0 else j
            continue
        out.append(src[i]); i += 1
    return "".join(out)

def measure(src):
    return len(re.sub(r"\s+", "", strip_comments(src)))

p = argparse.ArgumentParser()
p.add_argument("file", nargs="?")
p.add_argument("--new", type=int, help="不給檔案時，直接給新證明的長度")
p.add_argument("--old", type=int, help="原本（已合併）證明的長度")
a = p.parse_args()
if a.file:
    src = open(a.file, encoding="utf-8").read()
    new = measure(src)
    print(f"{a.file}：原文 {len(src)} 字元，去掉註解與空白後 {new} 字元")
else:
    new = a.new
if a.old:
    old = a.old
    need5 = old * 0.95
    need20 = old - 20
    print(f"原證明 {old} 字元 → 新證明要 ≤ {need5:g}（短 5%）且 ≤ {need20}（短 20 字元）")
    ok5, ok20 = new <= need5, new <= need20
    print(f"  新證明 {new} 字元：短了 {old - new} 字元（{(old - new) / old:.1%}）")
    print(f"  5% 門檻：{'過' if ok5 else '沒過'}；20 字元門檻：{'過' if ok20 else '沒過'}")
    print("結論：" + ("符合更短證明的條件" if ok5 and ok20 else "不符合，送了也不會取代原證明"))
