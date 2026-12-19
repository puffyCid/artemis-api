#!/usr/bin/env node

const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const versionsPath = path.join(__dirname, "..", "docs-versions.json");
const fallbackLatest = "v0.20.0";

function readTags() {
    try {
        return execSync("git tag -l 'v*' --sort=-v:refname", {
            encoding: "utf8",
            stdio: ["ignore", "pipe", "ignore"],
        })
            .split("\n").map((tag) => tag.trim())
            .filter((tag) => /^v[0-9]/.test(tag));
    } catch {
        return [];
    }
}

const versions = readTags();

const latest = versions[0] || fallbackLatest;

fs.writeFileSync(versionsPath, `${JSON.stringify({ latest, versions }, null, 2)}\n`);