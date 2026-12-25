/**
 * Saves test recordings to eval/clips, for the /#record page.
 *
 * This is a plugin for Vite's local development server only. The built app that
 * people use doesn't contain it, so Padi itself can never save a recording.
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import type { Plugin } from "vite";

const EVAL_FOLDER = resolve(import.meta.dirname, "../../eval");
const MAX_BYTES = 2_000_000;
const CLIP_NAME = /^clips\/[A-Za-z0-9_-]+\.webm$/;

type Row = { file: string; printed: string; said: string; mistake: boolean; saved: boolean };

/** The clips to record: 10 correct names, 5 mistakes, then the rest. */
async function readRows(): Promise<Row[]> {
  const text = await readFile(resolve(EVAL_FOLDER, "clips.csv"), "utf-8");
  const [header, ...lines] = text.replace(/^\ufeff/, "").trim().split(/\r?\n/);
  const names = header.split(",");
  const rows = lines
    .map((line) => {
      const cells = line.split(",");
      const get = (name: string) => (cells[names.indexOf(name)] ?? "").trim().normalize("NFC");
      const [file, printed, said] = [get("file"), get("printed"), get("said")];
      const saved = existsSync(resolve(EVAL_FOLDER, file));
      return { file, printed, said, mistake: printed !== said, saved };
    })
    .filter((row) => CLIP_NAME.test(row.file));
  const correct = rows.filter((row) => !row.mistake);
  const mistakes = rows.filter((row) => row.mistake);
  return [
    ...correct.slice(0, 10),
    ...mistakes.slice(0, 5),
    ...correct.slice(10),
    ...mistakes.slice(5),
  ];
}

export function saveClips(): Plugin {
  return {
    name: "padi-save-clips",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/local/clips", async (request, response) => {
        const reply = (status: number, body: unknown) => {
          response.statusCode = status;
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.end(JSON.stringify(body));
        };
        try {
          const rows = await readRows();
          if (request.method === "GET") return reply(200, rows);
          if (request.method !== "POST") return reply(405, { detail: "Not allowed." });

          // Only a file listed in clips.csv can be written.
          const file = new URL(request.url ?? "", "http://local").searchParams.get("file");
          const row = rows.find((candidate) => candidate.file === file);
          if (!row) return reply(400, { detail: "This clip is not in clips.csv." });
          if (!request.headers["content-type"]?.startsWith("audio/webm")) {
            return reply(415, { detail: "Please record in Chrome." });
          }
          const chunks: Buffer[] = [];
          let size = 0;
          for await (const chunk of request) {
            size += chunk.length;
            if (size > MAX_BYTES) return reply(413, { detail: "The clip is too long." });
            chunks.push(chunk);
          }
          if (size === 0) return reply(400, { detail: "The clip is empty." });

          const path = resolve(EVAL_FOLDER, row.file);
          await mkdir(dirname(path), { recursive: true });
          // "wx" refuses to replace a clip that is already there.
          await writeFile(path, Buffer.concat(chunks), { flag: "wx" });
          reply(200, { saved: row.file });
        } catch (error) {
          const exists = (error as NodeJS.ErrnoException).code === "EEXIST";
          reply(exists ? 409 : 500, {
            detail: exists ? "This clip was already saved." : "The clip could not be saved.",
          });
        }
      });
    },
  };
}
