import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * iOS Safari dahil tüm tarayıcılarda for...of öncesinde değerin güvenli bir
 * dizi olmasını sağlar (undefined, null veya iterable olmayan nesnelerde hata atmaz).
 */
export function toSafeArray<T>(value: Iterable<T> | ArrayLike<T> | null | undefined): T[] {
  if (value == null) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    return Array.from(value) as unknown as T[];
  }
  if (typeof value === "object") {
    const obj = value as { [Symbol.iterator]?: unknown; length?: unknown };
    if (typeof obj[Symbol.iterator] === "function") {
      return Array.from(value as Iterable<T>);
    }
    if (typeof obj.length === "number" && obj.length >= 0) {
      return Array.from(value as ArrayLike<T>);
    }
  }
  return [];
}
