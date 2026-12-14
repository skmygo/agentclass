#!/usr/bin/env bash
# 迷你檢查器：本課自製，模仿題庫檢查的兩道關卡（不是官方的 tools/oma.sh check）
# 用法：bash minicheck.sh <檔案.lean>
f="$1"
probe="$(mktemp -d)/$(basename "$f")"
{ cat "$f"; echo; echo '#print axioms Demo.main'; } > "$probe"
start=$(date +%s%N)
out=$(lean "$probe" 2>&1); code=$?
ms=$(( ($(date +%s%N) - start) / 1000000 ))
# 關卡 1：Lean 自己的訊息（錯誤、警告）
printf '%s\n' "$out" | awk '/depends on axioms|does not depend on any axioms/{skip=1} !skip{print} skip&&/\]/{skip=0}' | sed "s|$probe|$f|g"
# 關卡 2：#print axioms 列出的公理
axioms=$(printf '%s' "$out" | tr '\n' ' ' | sed -n 's/.*depends on axioms: \[\([^]]*\)\].*/\1/p' | tr -s ' ' | sed 's/^ //; s/ $//')
echo "----"
echo "關卡 1 編譯：lean 結束碼 $code（$ms ms）"
echo "關卡 2 公理：${axioms:-（沒有用到任何公理）}"
extra=$(printf '%s' "$axioms" | tr ',' '\n' | tr -d ' ' | grep -v -x -e propext -e Classical.choice -e Quot.sound -e '' | paste -sd, - | sed 's/,/, /g')
if [ "$code" -ne 0 ]; then echo "迷你檢查結果：REJECTED（Lean 回報錯誤）"; exit 1; fi
if [ -n "$extra" ]; then echo "迷你檢查結果：REJECTED（用了不允許的公理：$extra）"; exit 1; fi
echo "迷你檢查結果：ACCEPTED（沒有錯誤；公理只在 propext、Classical.choice、Quot.sound 之內）"
