// Build one public snapshot. The browser never receives an API token.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const login = "Barathkumar-17";
// Team projects already listed separately or outside the portfolio's OSS count.
const excluded = ["Hexraei/CrownZero", "Hexraei/recall-agentathon", "Gokul-2k7/MythX"];
const skip = new Set(excluded.map(repo => repo.toLowerCase()));
const search = ["is:pr", "is:merged", "is:public", "author:"+login, "-user:"+login,
  ...excluded.map(repo => "-repo:"+repo)].join(" ");

function query(cursor) {
  const graphql = `query ($login: String!, $cursor: String, $calendar: Boolean!) {
    user(login: $login) {
      contributionsCollection @include(if: $calendar) {
        contributionCalendar { weeks { contributionDays { date contributionCount } } }
      }
      pullRequests(first: 100, states: [MERGED], after: $cursor) {
        pageInfo { hasNextPage endCursor }
        nodes { number title mergedAt repository { nameWithOwner visibility } }
      }
    }
  }`;
  const input = JSON.stringify({query: graphql, variables: {login, cursor, calendar: !cursor}});
  const body = execFileSync("gh", ["api", "graphql", "--input", "-"], { input, encoding:"utf8" });
  const result = JSON.parse(body);
  if (result.errors || !result.data?.user) throw Error("Incomplete GitHub response");
  return result.data.user;
}

export function snapshot(page = query) {
  const prs = new Map();
  let cursor = null, days;
  do {
    const response = page(cursor);
    if (!cursor) {
      days = response.contributionsCollection.contributionCalendar.weeks
        .flatMap(week => week.contributionDays).slice(-182);
    }
    const {nodes, pageInfo} = response.pullRequests;
    for (const {repository, number, title, mergedAt} of nodes) {
      if (repository?.visibility !== "PUBLIC" || !mergedAt) continue;
      const repo = repository.nameWithOwner;
      const key = repo.toLowerCase();
      if (skip.has(key) || key.startsWith(login.toLowerCase()+"/")) continue;
      if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !Number.isSafeInteger(number) || number < 1 ||
          typeof title !== "string" || !Number.isFinite(Date.parse(mergedAt))) {
        throw Error("Invalid public pull request");
      }
      prs.set(key+"#"+number, {repo, number, title, mergedAt});
    }
    if (pageInfo.hasNextPage && (!pageInfo.endCursor || pageInfo.endCursor === cursor)) {
      throw Error("Missing pagination cursor");
    }
    cursor = pageInfo.hasNextPage ? pageInfo.endCursor : null;
  } while (cursor);

  if (!prs.size || days.length !== 182 || days.some(({date, contributionCount}, i) =>
    !Number.isSafeInteger(contributionCount) || contributionCount < 0 ||
    Date.parse(date) !== Date.parse(days[0].date) + i*86400000)) {
    throw Error("Incomplete activity. Keeping the last published snapshot.");
  }
  const pulls = [...prs.values()].sort((a,b) => b.mergedAt.localeCompare(a.mergedAt) ||
    a.repo.localeCompare(b.repo) || b.number-a.number);
  return {version:1, search, pulls, start:days[0].date, counts:days.map(day => day.contributionCount)};
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const data = snapshot();
  writeFileSync(process.argv[2], JSON.stringify(data, null, 2)+"\n");
  console.log(data.pulls.length, "external public merges across",
    new Set(data.pulls.map(pr => pr.repo)).size, "repositories.");
}
