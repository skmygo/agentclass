-- 本課自己寫的簡化版陳述（和題庫原檔的寫法不同，檢查的是同一件事）
namespace Demo

/-- 拉丁方：每格是 0–9，每一列、每一行裡沒有重複的數字 -/
def IsLatin (A : Fin 10 → Fin 10 → Nat) : Prop :=
  (∀ i j, A i j < 10) ∧
  (∀ i j k, j ≠ k → A i j ≠ A i k) ∧
  (∀ i j k, j ≠ k → A j i ≠ A k i)

/-- 正交：兩個方陣疊起來，100 個 (A, B) 配對全部不同 -/
def Orthogonal (A B : Fin 10 → Fin 10 → Nat) : Prop :=
  ∀ i j k l, (i, j) ≠ (k, l) → (A i j, B i j) ≠ (A k l, B k l)

def LTbl : List (List Nat) :=
  [[5, 1, 7, 8, 4, 9, 3, 2, 6, 0],
   [8, 5, 3, 1, 2, 6, 9, 0, 7, 4],
   [2, 4, 8, 6, 9, 7, 0, 1, 5, 3],
   [4, 3, 0, 5, 1, 8, 6, 7, 2, 9],
   [0, 7, 9, 3, 5, 2, 4, 8, 1, 6],
   [6, 9, 5, 7, 8, 4, 1, 3, 0, 2],
   [1, 8, 4, 2, 0, 3, 5, 6, 9, 7],
   [9, 6, 2, 0, 3, 1, 7, 5, 4, 8],
   [3, 0, 6, 4, 7, 5, 2, 9, 8, 1],
   [7, 2, 1, 9, 6, 0, 8, 4, 3, 5]]

def L (i j : Fin 10) : Nat := (LTbl.getD i.val []).getD j.val 0

def MTbl : List (List Nat) :=
  [[1, 6, 4, 9, 3, 8, 7, 0, 2, 5],
   [5, 8, 2, 0, 9, 3, 6, 4, 1, 7],
   [7, 4, 8, 5, 2, 9, 3, 1, 6, 0],
   [2, 3, 0, 4, 8, 6, 9, 7, 5, 1],
   [8, 0, 9, 1, 7, 4, 5, 2, 3, 6],
   [4, 5, 3, 6, 1, 0, 2, 9, 7, 8],
   [9, 7, 1, 3, 6, 5, 0, 8, 4, 2],
   [0, 1, 6, 2, 4, 7, 8, 5, 9, 3],
   [6, 9, 7, 8, 5, 2, 1, 3, 0, 4],
   [3, 2, 5, 7, 0, 1, 4, 6, 8, 9]]

def M (i j : Fin 10) : Nat := (MTbl.getD i.val []).getD j.val 0

theorem main : ∃ A B, IsLatin A ∧ IsLatin B ∧ Orthogonal A B := by
  refine ⟨L, M, ?_, ?_, ?_⟩
  · unfold IsLatin; decide +kernel
  · unfold IsLatin; decide +kernel
  · unfold Orthogonal; decide +kernel
end Demo
