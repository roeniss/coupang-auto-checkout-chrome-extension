/**
 * 스토어에 올릴 zip을 dist에 만든다.
 *
 * - extension.zip: Chrome, Edge, 웨일
 * - firefox.zip: Firefox. 백그라운드 서비스 워커를 지원하지 않고 추가 정보가 필요해 manifest.json만 다름
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

function zip(directory, name) {
  const file = path.resolve("dist", name);
  rmSync(file, { force: true });
  execFileSync("zip", ["-qr", file, ".", "-x", ".*"], { cwd: directory });
}

mkdirSync("dist", { recursive: true });
zip("extension", "extension.zip");

const { minimum_chrome_version, background, ...manifest } = JSON.parse(
  readFileSync("extension/manifest.json", "utf8"),
);
manifest.background = { scripts: [background.service_worker], type: background.type };
manifest.browser_specific_settings = {
  gecko: {
    id: "coupang-pin-autofill@roeniss",
    strict_min_version: "140.0",
    // 기기 밖으로 보내는 정보가 없음
    data_collection_permissions: { required: ["none"] },
  },
};

rmSync("dist/firefox", { recursive: true, force: true });
cpSync("extension", "dist/firefox", { recursive: true });
writeFileSync("dist/firefox/manifest.json", JSON.stringify(manifest, null, 2) + "\n");
zip("dist/firefox", "firefox.zip");
