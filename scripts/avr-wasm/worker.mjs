import { buildSketch } from "./builder.mjs";

self.addEventListener("message", async (event) => {
  const { id, ...options } = event.data;
  try {
    self.postMessage({ id, ok: true, result: await buildSketch(options) });
  } catch (error) {
    self.postMessage({ id, ok: false, error: { message: String(error?.message || error) } });
  }
});
