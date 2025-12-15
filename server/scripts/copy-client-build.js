import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// client dist path
const clientDist = path.join(__dirname, "..", "..", "..", "client", "dist");
// server public path
const publicDir = path.join(__dirname, "..", "public");

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(srcPath, destPath);
    else fs.copyFileSync(srcPath, destPath);
  }
}

if (!fs.existsSync(clientDist)) {
  console.error("❌ client/dist not found. Build the client first.");
  process.exit(1);
}

// Clean old public
if (fs.existsSync(publicDir)) fs.rmSync(publicDir, { recursive: true, force: true });

copyDir(clientDist, publicDir);
console.log("✅ Copied client/dist to server/public");
