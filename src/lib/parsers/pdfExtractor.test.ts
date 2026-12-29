import { describe, expect, it } from "vitest";
import { ensureReadableStreamAsyncIterator } from "./pdfExtractor";

describe("pdfExtractor iOS Safari uyumluluğu", () => {
  it("ReadableStream.prototype[Symbol.asyncIterator] eksik olduğunda (iOS 16-17 Safari) polyfill ekler ve for-await çalışır", async () => {
    const proto = ReadableStream.prototype as ReadableStream<number> & {
      [Symbol.asyncIterator]?: unknown;
    };
    const original = proto[Symbol.asyncIterator];

    try {
      delete proto[Symbol.asyncIterator];
      expect(proto[Symbol.asyncIterator]).toBeUndefined();

      ensureReadableStreamAsyncIterator();
      expect(typeof proto[Symbol.asyncIterator]).toBe("function");

      const stream = new ReadableStream<number>({
        start(controller) {
          controller.enqueue(10);
          controller.enqueue(20);
          controller.close();
        },
      });

      const collected: number[] = [];
      for await (const chunk of stream as unknown as AsyncIterable<number>) {
        collected.push(chunk);
      }

      expect(collected).toEqual([10, 20]);
    } finally {
      if (original !== undefined) {
        Object.defineProperty(proto, Symbol.asyncIterator, {
          configurable: true,
          writable: true,
          value: original,
        });
      }
    }
  });
});
