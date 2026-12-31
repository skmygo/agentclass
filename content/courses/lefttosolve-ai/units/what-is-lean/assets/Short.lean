-- 第 3 層的另一種寫法：交給 omega（同一個主張，證明只有兩行）
def double (n : Nat) : Nat := n + n

theorem double_eq_two_mul (n : Nat) : double n = 2 * n := by
  unfold double   -- 把 double n 換成定義：n + n
  omega           -- 剩下 n + n = 2 * n，交給 omega 自動整理加法
