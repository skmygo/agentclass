-- 1. 像 Python 一樣：定義函數、算出答案
def double (n : Nat) : Nat := n + n

#eval double 3
#eval double 100

-- 2. 檢查一個具體的事實（像 Python 的 assert）
example : double 3 = 6 := by decide

-- 3. 證明「所有」自然數 n 都成立（Python 做不到）
theorem double_eq_two_mul (n : Nat) : double n = 2 * n := by
  calc
    double n = n + n     := by rfl                   -- 展開 double 的定義
    _        = 1 * n + n := by rw [Nat.one_mul]      -- 利用 1 * n = n
    _        = 2 * n     := by rw [Nat.succ_mul 1 n] -- 利用 (1 + 1) * n = 1 * n + n

-- 4. 說錯了：會被擋下
theorem wrong : double 3 = 7 := by decide

-- 5. 一般性的錯誤說法：Lean 會給反例的線索
theorem wrong_general (n : Nat) : double n = n := by
  unfold double
  omega

-- 6. sorry：先欠著（網站禁止）
theorem owe (n : Nat) : n ≤ double n := by sorry

-- 7. 用了哪些公理（網站只允許三個標準公理）
#print axioms double_eq_two_mul
