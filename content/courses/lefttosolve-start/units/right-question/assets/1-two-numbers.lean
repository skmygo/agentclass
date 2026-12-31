/-- 質數：比 1 大，而且只能被 1 和自己整除 -/
def IsPrime (n : Nat) : Prop := 1 < n ∧ ∀ d, d < n + 1 → d ∣ n → d = 1 ∨ d = n
instance (n : Nat) : Decidable (IsPrime n) := by unfold IsPrime; infer_instance

/-- 改寫 1：每個大於 2 的偶數，都能寫成兩個數相加（少了「質」） -/
theorem rewriteA : ∀ n : Nat, 2 < n → n % 2 = 0 → ∃ a b : Nat, a + b = n := by
  intro n _ _
  exact ⟨1, n - 1, by omega⟩
