#!/usr/bin/env node
import dotenv from "dotenv";
dotenv.config();

import { createOctokit, listPrFiles } from "./githubClient.js";
import { createOpenAI, reviewWithOpenAI } from "./openaiClient.js";
import { chunkPatch, buildMessagesForChunk, tryParseJson } from "./reviewer.js";

const OWNER = process.env.REPO_OWNER || process.env.GITHUB_REPOSITORY_OWNER || process.env.GITHUB_ACTOR;
const REPO = process.env.REPO_NAME || (process.env.GITHUB_REPOSITORY || "").split("/")[1];
const PR_NUMBER = parseInt(process.env.PR_NUMBER || process.env.GITHUB_REF?.match(/\d+$/)?.[0], 10);

async function run() {
  try {
    const ghToken = process.env.GITHUB_TOKEN;
    const openaiKey = process.env.OPENAI_API_KEY;
    if (!ghToken || !openaiKey) throw new Error("Need GITHUB_TOKEN and OPENAI_API_KEY in env");

    const octokit = createOctokit(ghToken);
    const openai = createOpenAI(openaiKey);

    if (!OWNER || !REPO || !PR_NUMBER) {
      console.log("OWNER/REPO/PR_NUMBER missing - for local test set env or use GitHub Actions' env.");
      console.log({ OWNER, REPO, PR_NUMBER });
    }

    console.log(`Fetching PR files for ${OWNER}/${REPO} #${PR_NUMBER} ...`);
    const files = await listPrFiles(octokit, OWNER, REPO, PR_NUMBER);

    if (!files || files.length === 0) {
      console.log("No files changed or couldn't fetch files.");
      return;
    }

    // Limit to first N files to avoid token overuse
    const MAX_FILES = parseInt(process.env.MAX_FILES || "10", 10);
    const filesToReview = files.slice(0, MAX_FILES);

    for (const f of filesToReview) {
      console.log(`Reviewing ${f.filename} (${f.status})`);
      const patches = chunkPatch(f.patch || "");
      for (const patchChunk of patches) {
        const messages = buildMessagesForChunk(f.filename, patchChunk);
        const answer = await reviewWithOpenAI(openai, messages, process.env.OPENAI_MODEL || "gpt-4o");
        const parsed = tryParseJson(answer);
        console.log("Model output (parsed):", parsed);
        // For now we print results. In Action, we'd post comments using octokit.pulls.createReviewComment / createReview
      }
    }

    console.log("Done local review pass. In GitHub Actions we'll post comments.");
  } catch (err) {
    console.error("Error:", err);
    process.exit(1);
  }
}

run();
