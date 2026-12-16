import { workloadSchema } from "./validation/workload";
import type { Workload } from "./types";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadWorkload(storage: StorageLike, key: string): Workload | null {
  try {
    const stored = storage.getItem(key);
    if (!stored) return null;

    const parsed: unknown = JSON.parse(stored);
    const result = workloadSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function saveWorkload(storage: StorageLike, key: string, workload: Workload): boolean {
  try {
    storage.setItem(key, JSON.stringify(workload));
    return true;
  } catch {
    return false;
  }
}