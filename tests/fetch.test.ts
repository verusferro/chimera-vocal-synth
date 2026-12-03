/** A show's download that stalls is asked for again (it hung "Loading the song…" for ever). */
import { expect, test } from "bun:test";
import { fetchOk } from "../src/show/fetch.ts";

test("a download that stops arriving is asked for again; a failed status is not", async () => {
  let calls = 0;
  const server = Bun.serve({
    port: 0,
    fetch(req) {
      if (new URL(req.url).pathname === "/missing") return new Response("no", { status: 404 });
      calls++;
      // the first answer sends a little and then nothing more, as a stalled HTTP/3 stream
      const stall = calls === 1;
      return new Response(new ReadableStream({
        start(c) {
          c.enqueue(new TextEncoder().encode('{"ok":'));
          if (!stall) {
            c.enqueue(new TextEncoder().encode("true}"));
            c.close();
          }
        },
      }));
    },
  });
  try {
    const r = await fetchOk(`http://localhost:${server.port}/show.json`, 3, 200);
    expect(await r.json()).toEqual({ ok: true });
    expect(calls).toBe(2);
    await expect(fetchOk(`http://localhost:${server.port}/missing`, 3, 200)).rejects.toThrow("404");
  } finally {
    server.stop(true);
  }
});
