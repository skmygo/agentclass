# 產生 8 種「刪除權限」組合：檔名 del-XYZ.lean，X、Y、Z 依序是管理員、會員、訪客能不能刪除（Y＝可以，N＝不行）
for a in Y N; do for m in Y N; do for g in Y N; do
  b() { [ "$1" = Y ] && echo true || echo false; }
  cat > "del-$a$m$g.lean" <<LEAN
-- 刪除權限：管理員 $a、會員 $m、訪客 $g（Y＝可以刪除，N＝不行）
inductive Role where
  | admin | member | guest
  deriving Repr, DecidableEq

inductive Action where
  | read | write | delete
  deriving Repr, DecidableEq

def rules : Role → Action → Bool
  | .admin,  .delete => $(b $a)
  | .admin,  _       => true
  | .member, .delete => $(b $m)
  | .member, _       => true
  | .guest,  .delete => $(b $g)
  | .guest,  .read   => true
  | .guest,  _       => false

-- 安全規則：只有管理員能刪除
theorem only_admin_deletes (r : Role) (h : rules r .delete = true) : r = .admin := by
  cases r <;> first | rfl | simp [rules] at h
LEAN
done; done; done
