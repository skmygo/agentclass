/-! 範例一：權限規則（極簡版的授權檢查） -/
inductive Role where
  | admin | member | guest
  deriving Repr, DecidableEq

inductive Action where
  | read | write | delete
  deriving Repr, DecidableEq

-- 上線版的規則：誰可以做什麼
def allowed : Role → Action → Bool
  | .admin,  _       => true
  | .member, .delete => false
  | .member, _       => true
  | .guest,  .read   => true
  | .guest,  _       => false

#eval allowed .guest .read
#eval allowed .guest .delete

-- 安全規則：只有管理員能刪除（對每一種角色都檢查）
theorem only_admin_deletes (r : Role) (h : allowed r .delete = true) : r = .admin := by
  cases r <;> first | rfl | simp [allowed] at h

-- 改版：想讓會員多一個功能，不小心把「刪除」也放行了
def allowedV2 : Role → Action → Bool
  | .admin,  _       => true
  | .member, _       => true
  | .guest,  .read   => true
  | .guest,  _       => false

theorem only_admin_deletes_v2 (r : Role) (h : allowedV2 r .delete = true) : r = .admin := by
  cases r <;> first | rfl | simp [allowedV2] at h

/-! 範例二：索引不能超出範圍（off-by-one，差一錯誤） -/
def safeIndex (i n : Nat) : Nat := if i < n then i else n - 1

theorem safeIndex_ok (i n : Nat) (hn : 0 < n) : safeIndex i n < n := by
  unfold safeIndex
  split <;> omega

-- 只差一個符號：< 寫成 ≤
def buggyIndex (i n : Nat) : Nat := if i ≤ n then i else n - 1

#eval buggyIndex 5 5

theorem buggyIndex_ok (i n : Nat) (hn : 0 < n) : buggyIndex i n < n := by
  unfold buggyIndex
  split <;> omega

#print axioms only_admin_deletes
#print axioms safeIndex_ok
