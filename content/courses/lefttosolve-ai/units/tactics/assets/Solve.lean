import Mathlib

-- 已知 x + y = 10、x - y = 2，證明 x * y = 24
example (x y : ℝ) (h₁ : x + y = 10) (h₂ : x - y = 2) : x * y = 24 := by
  have hx : x = 6 := by linarith
  have hy : y = 4 := by linarith
  rw [hx, hy]
  norm_num
