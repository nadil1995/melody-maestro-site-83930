#!/usr/bin/env node
// Prints an ADMIN_PASSWORD_HASH for terraform.tfvars (admin_password_hash).
// Usage:  node infra/api/hash-password.mjs
// The password is read from the terminal without echoing, and never stored.

import { hashPassword } from "./auth.mjs";

process.stdout.write("New admin password: ");
process.stdin.setRawMode?.(true);
let pw = "";
process.stdin.on("data", (buf) => {
  for (const ch of buf.toString("utf8")) {
    if (ch === "\r" || ch === "\n") {
      process.stdin.setRawMode?.(false);
      process.stdout.write("\n");
      if (pw.length < 10) {
        console.error("Use at least 10 characters.");
        process.exit(1);
      }
      console.log(`\nadmin_password_hash = "${hashPassword(pw)}"`);
      process.exit(0);
    } else if (ch === "\u0003") {
      process.exit(130);
    } else if (ch === "\u007f") {
      pw = pw.slice(0, -1);
    } else {
      pw += ch;
    }
  }
});
