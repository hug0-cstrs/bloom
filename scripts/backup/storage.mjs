// Reads or writes files of a Supabase bucket through its S3 endpoint (D42).
// Usage: node storage.mjs get|put|delete <bucket> < list
// The list has one "path<TAB>local file" per line. Needs STORAGE_S3_URL, STORAGE_S3_REGION,
// STORAGE_S3_KEY_ID and STORAGE_S3_SECRET. Signed here because curl signs differently from one
// version to the next. Never prints a path: the workflow logs are public.
import { createHash, createHmac } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { text } from "node:stream/consumers";

const PARALLEL = 6;
const TRIES = 3;

const [action, bucket] = process.argv.slice(2);
const { STORAGE_S3_URL, STORAGE_S3_REGION, STORAGE_S3_KEY_ID, STORAGE_S3_SECRET } = process.env;
const method = { get: "GET", put: "PUT", delete: "DELETE" }[action];
if (!method || !bucket) fail("Usage: node storage.mjs get|put|delete <bucket> < list");
if (!STORAGE_S3_URL || !STORAGE_S3_REGION || !STORAGE_S3_KEY_ID || !STORAGE_S3_SECRET) {
  fail("Photo storage not configured: STORAGE_S3_URL, STORAGE_S3_KEY_ID or STORAGE_S3_SECRET");
}

function fail(message) {
  console.error(`::error::${message}`);
  process.exit(1);
}

const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const hmac = (key, data) => createHmac("sha256", key).update(data).digest();

/** AWS Signature Version 4, for a path made of plain characters only. */
function sign(url, body) {
  const time = new Date().toISOString().replace(/[-:]|\.\d{3}/g, "");
  const day = time.slice(0, 8);
  const headers = { host: url.host, "x-amz-content-sha256": sha256(body), "x-amz-date": time };
  const names = Object.keys(headers).join(";");
  const lines = Object.entries(headers).map(([name, value]) => `${name}:${value}\n`);
  const request = [method, url.pathname, "", lines.join(""), names, sha256(body)].join("\n");
  const scope = `${day}/${STORAGE_S3_REGION}/s3/aws4_request`;
  const key = [day, STORAGE_S3_REGION, "s3", "aws4_request"].reduce(
    (previous, part) => hmac(previous, part),
    `AWS4${STORAGE_S3_SECRET}`,
  );
  const signature = hmac(key, `AWS4-HMAC-SHA256\n${time}\n${scope}\n${sha256(request)}`);
  return {
    "x-amz-content-sha256": headers["x-amz-content-sha256"],
    "x-amz-date": time,
    authorization:
      `AWS4-HMAC-SHA256 Credential=${STORAGE_S3_KEY_ID}/${scope}, ` +
      `SignedHeaders=${names}, Signature=${signature.toString("hex")}`,
  };
}

/** Returns what went wrong, or null. */
async function transfer(path, file) {
  const url = new URL(`${STORAGE_S3_URL}/${bucket}/${path}`);
  const body = method === "PUT" ? await readFile(file) : "";
  let problem = null;
  for (let attempt = 1; attempt <= TRIES; attempt++) {
    try {
      const response = await fetch(url, {
        method,
        headers: { ...sign(url, body), ...(body && { "content-type": "image/jpeg" }) },
        body: body || undefined,
        signal: AbortSignal.timeout(30_000),
      });
      if (response.ok) {
        if (method !== "GET") return null;
        const data = Buffer.from(await response.arrayBuffer());
        if (data[0] !== 0xff || data[1] !== 0xd8) return "not a JPEG";
        // Renamed once complete: a half-written file is never taken for a photo.
        await writeFile(`${file}.part`, data);
        await rename(`${file}.part`, file);
        return null;
      }
      problem = `HTTP ${response.status}`;
      if (response.status < 500 && response.status !== 429) return problem;
    } catch {
      problem = "no answer";
    }
    await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
  }
  return problem;
}

const list = (await text(process.stdin)).split("\n").filter(Boolean);
if (list.some((line) => !/^[\w./-]+\t.+$/.test(line))) fail("Unexpected path in the list");

const problems = new Set();
const queue = list.values();
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    for (const line of queue) {
      const [path, file] = line.split("\t");
      const problem = await transfer(path, file);
      if (problem) problems.add(problem);
    }
  }),
);
if (problems.size > 0) fail(`Some photos failed (${action}: ${[...problems].join(", ")})`);
