/-- 質數：比 1 大，而且只能被 1 和自己整除 -/
def IsPrime (n : Nat) : Prop := 1 < n ∧ ∀ d, d < n + 1 → d ∣ n → d = 1 ∨ d = n
instance (n : Nat) : Decidable (IsPrime n) := by unfold IsPrime; infer_instance

set_option maxRecDepth 100000 in
/-- 改寫 2：從 4 到 100 的每個偶數，都能寫成兩個質數相加（只管到 100） -/
theorem rewriteB : ∀ n, n < 101 → 2 < n → n % 2 = 0 →
    ∃ p, p < n ∧ IsPrime p ∧ IsPrime (n - p) := by
  decide +kernel
