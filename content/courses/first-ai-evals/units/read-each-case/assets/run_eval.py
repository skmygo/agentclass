import json

from agent import answer


def grade(got: str, expected: str) -> bool:
    clean = got.replace(",", "").replace("元", "").strip()
    return clean == expected


cases = json.load(open("cases.json", encoding="utf-8"))
score = {}
for c in cases:
    got = answer(c["id"])
    ok = grade(got, c["expected"])
    total, passed = score.get(c["kind"], (0, 0))
    score[c["kind"]] = (total + 1, passed + ok)
    print(f"{'通過' if ok else '沒過'}  {c['id']}  回答：{got}  標準答案：{c['expected']}")
for kind, (total, passed) in score.items():
    print(f"{kind}：{passed}/{total}")
