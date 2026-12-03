// Encodes the Remotion chapter masters into web renditions under public/media/.
//
//   node scripts/encode.mjs --masters <dir with *.mp4 masters> [--ffmpeg <path>] [--only <id>]
//
// For each chapter: AV1 (WebM) at 1080p and 720p and H.264 (MP4, faststart) at 720p, 30 fps, no audio,
// plus AVIF and WebP posters. Masters come from the motion_videos repo, branch portfolio-chapters
// (out/portfolio/*.mp4), rendered at 1920x1080, 60 fps.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, v, i, a) => (v.startsWith("--") ? [...acc, [v.slice(2), a[i + 1]]] : acc), []),
);
const masters = args.masters;
const ffmpeg = args.ffmpeg || "ffmpeg";
if (!masters) {
  console.error("usage: node scripts/encode.mjs --masters <dir> [--ffmpeg <path>] [--only <id>]");
  process.exit(1);
}

// id -> [output folder, output slug, poster time in seconds]
export const CHAPTERS = {
  FinCh1Question: ["finance", "01-question", 7.0],
  FinCh2Architecture: ["finance", "02-architecture", 9.5],
  FinCh3Headline: ["finance", "03-headline", 4.5],
  FinCh4Grain: ["finance", "04-grain", 10.5],
  FinCh5Proof: ["finance", "05-proof", 11.5],
  AgentCh1Constraint: ["agent", "01-constraint", 6.6],
  AgentCh2Prompt: ["agent", "02-prompt", 6.5],
  AgentCh3Model: ["agent", "03-model", 9.0],
  AgentCh4Report: ["agent", "04-report", 11.5],
  AgentCh5DaxTieOut: ["agent", "05-dax-tie-out", 4.0],
  AgentCh6Engine: ["agent", "06-engine", 9.5],
  AgentCh7Governance: ["agent", "07-governance", 2.5],
  AgentCh8Gates: ["agent", "08-gates", 4.5],
};

const run = (argv) => {
  const r = spawnSync(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", ...argv], { stdio: "inherit" });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${argv.join(" ")}`);
};
const kb = (p) => `${Math.round(statSync(p).size / 1024)} KB`;

for (const [id, [folder, slug, posterAt]] of Object.entries(CHAPTERS)) {
  if (args.only && args.only !== id) continue;
  const src = join(masters, `${id}.mp4`);
  if (!existsSync(src)) {
    console.warn(`missing master ${src}`);
    continue;
  }
  const dir = join("public", "media", folder);
  mkdirSync(dir, { recursive: true });
  for (const h of [1080, 720]) {
    const vf = `fps=30,scale=-2:${h}:flags=lanczos`;
    const webm = join(dir, `${slug}-${h}.webm`);
    const mp4 = join(dir, `${slug}-${h}.mp4`);
    run(["-i", src, "-vf", vf, "-an", "-c:v", "libsvtav1", "-preset", "6", "-crf", h === 1080 ? "36" : "38", "-g", "120", "-pix_fmt", "yuv420p10le", webm]);
    // H.264 is the fallback for browsers without AV1 decode, so it ships at 720p only.
    if (h === 720) run(["-i", src, "-vf", vf, "-an", "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "26", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4]);
    console.log(`${id} ${h}p  av1 ${kb(webm)}${h === 720 ? `  h264 ${kb(mp4)}` : ""}`);
  }
  const avif = join(dir, `${slug}-poster.avif`);
  const webp = join(dir, `${slug}-poster.webp`);
  const pvf = "scale=1280:-2:flags=lanczos";
  run(["-ss", String(posterAt), "-i", src, "-frames:v", "1", "-vf", pvf, "-c:v", "libaom-av1", "-still-picture", "1", "-crf", "32", avif]);
  run(["-ss", String(posterAt), "-i", src, "-frames:v", "1", "-vf", pvf, "-c:v", "libwebp", "-quality", "80", webp]);
  console.log(`${id} poster  avif ${kb(avif)}  webp ${kb(webp)}`);
}
