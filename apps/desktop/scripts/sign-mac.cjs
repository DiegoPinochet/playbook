const { execFileSync } = require("node:child_process");
const { join } = require("node:path");

/**
 * electron-builder leaves the app with Electron's own signature, which no longer matches once the
 * app is packed. macOS then calls a downloaded copy "damaged" and only offers to delete it. Signing
 * the whole bundle without a certificate is enough for people to be able to approve it themselves.
 */
exports.default = async function signMac(context) {
  if (context.electronPlatformName !== "darwin") return;
  const app = join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  execFileSync("codesign", ["--force", "--deep", "--sign", "-", app], { stdio: "inherit" });
  execFileSync("codesign", ["--verify", "--deep", "--strict", app], { stdio: "inherit" });
};
