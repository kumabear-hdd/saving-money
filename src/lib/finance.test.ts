import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addIncome,
  adjustBalance,
  computeMetrics,
  createEmptyState,
  createWishlistGoal,
  deleteWishlistGoal,
  depositToGoal,
  FinanceValidationError,
  formatIDR,
  formatPercent,
  getGoalProgress,
  initializeAccount,
  parseNumericInput,
  purchaseGoal,
  updateWishlistGoal,
  withdrawFromGoal,
} from './finance';

test('exact user prompt financial simulation: 500k -> 50k -> 100k -> +200k -> +150k -> purchase', () => {
  let state = createEmptyState();
  state = initializeAccount(state, { initialBalance: 500000, userName: 'Daffa' });

  let metrics = computeMetrics(state);
  assert.equal(metrics.availableBalance, 500000);
  assert.equal(metrics.totalSavings, 0);

  const created = createWishlistGoal(state, { name: 'Sepatu', targetPrice: 300000 });
  state = created.state;
  const shoeId = created.goal.id;

  // Step 1: Deposit Rp50.000
  const dep1 = depositToGoal(state, { goalId: shoeId, amount: 50000, idempotencyKey: 'dep-1' });
  state = dep1.state;
  metrics = computeMetrics(state);
  assert.equal(metrics.availableBalance, 450000);
  assert.equal(metrics.totalSavings, 50000);
  assert.equal(dep1.goal.savedAmount, 50000);
  assert.equal(dep1.justAchieved, false);

  const prog1 = getGoalProgress(dep1.goal);
  assert.equal(prog1.remaining, 250000);
  assert.equal(formatPercent(prog1.progress), '16,67%');

  // Step 2: Deposit Rp100.000
  const dep2 = depositToGoal(state, { goalId: shoeId, amount: 100000, idempotencyKey: 'dep-2' });
  state = dep2.state;
  metrics = computeMetrics(state);
  assert.equal(metrics.availableBalance, 350000);
  assert.equal(metrics.totalSavings, 150000);
  const prog2 = getGoalProgress(dep2.goal);
  assert.equal(prog2.remaining, 150000);
  assert.equal(prog2.progress, 50);

  // Step 3: Add income Rp200.000 (does NOT auto-allocate to goal)
  const inc = addIncome(state, {
    amount: 200000,
    incomeCategory: 'Gaji',
    description: 'Bonus proyek',
    idempotencyKey: 'inc-1',
  });
  state = inc.state;
  metrics = computeMetrics(state);
  assert.equal(metrics.availableBalance, 550000);
  assert.equal(metrics.totalSavings, 150000);

  // Step 4: Deposit remaining Rp150.000 -> TARGET TERCAPAI
  const dep3 = depositToGoal(state, { goalId: shoeId, amount: 150000, idempotencyKey: 'dep-3' });
  state = dep3.state;
  metrics = computeMetrics(state);
  assert.equal(metrics.availableBalance, 400000);
  assert.equal(metrics.totalSavings, 300000);
  assert.equal(dep3.justAchieved, true);
  assert.equal(getGoalProgress(dep3.goal).statusLabel, 'TARGET TERCAPAI');

  // Step 5: Mark as purchased -> active savings drops, available balance stays 400000 (no double deduction)
  const bought = purchaseGoal(state, { goalId: shoeId, idempotencyKey: 'buy-1' });
  state = bought.state;
  metrics = computeMetrics(state);
  assert.equal(metrics.availableBalance, 400000);
  assert.equal(metrics.totalSavings, 0);
  assert.equal(metrics.activeGoalsCount, 0);
  assert.equal(metrics.purchasedGoalsCount, 1);
  assert.equal(getGoalProgress(bought.goal).statusLabel, 'Sudah Dibeli');
});

test('prevents negative balance, over-deposit, over-withdrawal, and duplicate idempotency transactions', () => {
  let state = initializeAccount(createEmptyState(), { initialBalance: 100000 });
  const { state: s1, goal } = createWishlistGoal(state, { name: 'Headphone', targetPrice: 250000 });
  state = s1;

  // Deposit exceeding available balance
  assert.throws(
    () => depositToGoal(state, { goalId: goal.id, amount: 150000 }),
    FinanceValidationError
  );

  // Valid deposit of 80000 with idempotency key
  const dep = depositToGoal(state, { goalId: goal.id, amount: 80000, idempotencyKey: 'same-key' });
  state = dep.state;
  assert.equal(computeMetrics(state).availableBalance, 20000);

  // Duplicate submission with same idempotency key is a no-op
  const dup = depositToGoal(state, { goalId: goal.id, amount: 80000, idempotencyKey: 'same-key' });
  state = dup.state;
  assert.equal(dup.transaction, null);
  assert.equal(computeMetrics(state).availableBalance, 20000);
  assert.equal(state.transactions.length, 1);

  // Withdraw exceeding saved amount
  assert.throws(
    () => withdrawFromGoal(state, { goalId: goal.id, amount: 90000 }),
    FinanceValidationError
  );

  // Negative balance adjustment rejected
  assert.throws(
    () => adjustBalance(state, { direction: 'subtract', amount: 30000 }),
    FinanceValidationError
  );

  // Deposit exceeding remaining target rejected
  state = addIncome(state, { amount: 500000, incomeCategory: 'Bonus' }).state;
  assert.throws(
    () => depositToGoal(state, { goalId: goal.id, amount: 200000 }), // remaining is 170000
    FinanceValidationError
  );
});

test('editing target price recalculates remaining without altering transaction history; deleting goal refunds savings', () => {
  let state = initializeAccount(createEmptyState(), { initialBalance: 500000 });
  const created = createWishlistGoal(state, { name: 'Laptop', targetPrice: 500000 });
  state = created.state;
  const goalId = created.goal.id;

  state = depositToGoal(state, { goalId, amount: 200000 }).state;
  const txCountBefore = state.transactions.length;

  // Increase target price -> remaining updates, transactions untouched
  const updated = updateWishlistGoal(state, {
    goalId,
    name: 'Laptop Pro',
    targetPrice: 600000,
  });
  state = updated.state;
  assert.equal(state.transactions.length, txCountBefore);
  assert.equal(getGoalProgress(updated.goal).remaining, 400000);

  // Cannot lower target below already saved amount
  assert.throws(
    () => updateWishlistGoal(state, { goalId, name: 'Laptop Pro', targetPrice: 150000 }),
    FinanceValidationError
  );

  // Deleting active goal refunds saved amount back to available balance
  const deleted = deleteWishlistGoal(state, { goalId });
  state = deleted.state;
  assert.equal(deleted.refundedAmount, 200000);
  assert.equal(computeMetrics(state).availableBalance, 500000);
  assert.equal(computeMetrics(state).totalSavings, 0);
});

test('IDR formatting and numeric input parsing handle edge cases cleanly', () => {
  assert.equal(formatIDR(500000), 'Rp500.000');
  assert.equal(formatIDR(0), 'Rp0');
  assert.equal(parseNumericInput('Rp 250.000'), 250000);
  assert.equal(Number.isNaN(parseNumericInput('abc')), true);
});
