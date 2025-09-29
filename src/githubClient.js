import { Octokit } from "@octokit/rest";

export function createOctokit(githubToken) {
  if (!githubToken) throw new Error("GITHUB_TOKEN required");
  return new Octokit({ auth: githubToken });
}

/**
 * Helper: list files in PR
 */
export async function listPrFiles(octokit, owner, repo, pull_number) {
  const files = [];
  const per_page = 100;
  let page = 1;
  while (true) {
    const resp = await octokit.pulls.listFiles({
      owner,
      repo,
      pull_number,
      per_page,
      page
    });
    if (!resp.data || resp.data.length === 0) break;
    files.push(...resp.data);
    if (resp.data.length < per_page) break;
    page++;
  }
  return files; // array of { filename, status, additions, deletions, changes, patch }
}
