/**
 * Water Shell Admin — Firestore operations for scheduled stock changes.
 * Every mutation runs in a transaction on the product document, so concurrent admins,
 * multiple tabs and the due-time timer cannot double-apply or lose a schedule.
 */

import { doc, runTransaction } from 'firebase/firestore';
import { db } from './firebase';
import type { Product } from '../types';
import {
  addSchedule,
  applyDueSchedules,
  applyImmediateStock,
  cancelSchedule,
  nextScheduleAt,
  updateSchedule,
  validateScheduleInput,
  type StockSchedule,
} from './stockSchedule';

type ProductStock = Pick<Product, 'stock' | 'stockStatus' | 'stockSchedules' | 'nextStockScheduleAt'>;

async function mutateProduct<T>(
  productId: string,
  mutate: (product: ProductStock, now: Date) => { patch: Partial<Product>; result: T }
): Promise<T> {
  return runTransaction(db, async (tx) => {
    const ref = doc(db, 'products', productId);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Product no longer exists.');
    const now = new Date();
    const product = snap.data() as ProductStock;
    const { patch, result } = mutate(product, now);
    // Keep the scheduler's query index in step with the schedules (also repairs missing/stale values).
    const nextAt = nextScheduleAt(patch.stockSchedules ?? product.stockSchedules);
    const data: Partial<Product> = { ...patch };
    if ((product.nextStockScheduleAt ?? null) !== nextAt) data.nextStockScheduleAt = nextAt;
    if (Object.keys(data).length > 0) tx.update(ref, { ...data, updatedAt: now.toISOString() });
    return result;
  });
}

export interface ScheduleInput {
  delta: number;
  effectiveAt: string;
  note?: string;
}

export function createStockSchedule(productId: string, input: ScheduleInput): Promise<void> {
  return mutateProduct(productId, (product, now) => {
    const error = validateScheduleInput(input, now);
    if (error) throw new Error(error);
    if (typeof product.stock !== 'number') {
      throw new Error('Save a current unit count for this product before scheduling changes.');
    }
    const nowIso = now.toISOString();
    const schedule: StockSchedule = {
      id: `sch_${now.getTime().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      delta: input.delta,
      effectiveAt: new Date(input.effectiveAt).toISOString(),
      ...(input.note?.trim() ? { note: input.note.trim().slice(0, 200) } : {}),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    return { patch: { stockSchedules: addSchedule(product.stockSchedules, schedule) }, result: undefined };
  });
}

export function rescheduleStockSchedule(productId: string, scheduleId: string, input: ScheduleInput): Promise<void> {
  return mutateProduct(productId, (product, now) => {
    const error = validateScheduleInput(input, now);
    if (error) throw new Error(error);
    const patch = { delta: input.delta, effectiveAt: new Date(input.effectiveAt).toISOString(), note: input.note?.trim().slice(0, 200) };
    return { patch: { stockSchedules: updateSchedule(product.stockSchedules, scheduleId, patch, now) }, result: undefined };
  });
}

export function cancelStockSchedule(productId: string, scheduleId: string): Promise<void> {
  return mutateProduct(productId, (product, now) => ({
    patch: { stockSchedules: cancelSchedule(product.stockSchedules, scheduleId, now) },
    result: undefined,
  }));
}

/** Writes due schedules into stock/stockStatus. Returns how many were applied (0 if another tab already did). */
export function applyDueStockSchedules(productId: string): Promise<number> {
  return mutateProduct(productId, (product, now) => {
    const applied = applyDueSchedules(product, now);
    if (!applied) return { patch: {}, result: 0 };
    const { appliedCount, ...patch } = applied;
    return { patch, result: appliedCount };
  });
}

/** Immediate stock edit; due-but-unapplied schedules are superseded (see applyImmediateStock). */
export function setImmediateStock(productId: string, units: number): Promise<{ supersededCount: number }> {
  return mutateProduct(productId, (product, now) => {
    const { supersededCount, ...patch } = applyImmediateStock(product, units, now);
    return { patch, result: { supersededCount } };
  });
}
