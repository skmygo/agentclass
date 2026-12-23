/-- 質數：比 1 大，而且只能被 1 和自己整除 -/
def IsPrime (n : Nat) : Prop := 1 < n ∧ ∀ d, d < n + 1 → d ∣ n → d = 1 ∨ d = n
instance (n : Nat) : Decidable (IsPrime n) := by unfold IsPrime; infer_instance

/-- 改寫 4：有一個大於 2 的偶數，能寫成兩個質數相加（「每個」變成「有一個」） -/
theorem rewriteC : ∃ n : Nat, 2 < n ∧ n % 2 = 0 ∧ ∃ p q, IsPrime p ∧ IsPrime q ∧ p + q = n :=
  ⟨8, by decide, by decide, 3, 5, by decide, by decide, rfl⟩
