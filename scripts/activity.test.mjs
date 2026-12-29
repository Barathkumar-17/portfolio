import test from "node:test";
import assert from "node:assert/strict";
import { snapshot } from "./activity.mjs";

const days = Array.from({length:365}, (_, i) => ({
  date: new Date(Date.UTC(2026, 0, 1+i)).toISOString().slice(0,10),
  contributionCount: i
}));

function pr(nameWithOwner, number, visibility = "PUBLIC") {
  return {repository: {nameWithOwner, visibility}, number, title: "Sample "+number,
    mergedAt: "2026-12-02T08:00:00Z"};
}

function fixture(nodes, next = null) {
  return {
    contributionsCollection:{contributionCalendar:{weeks:[{contributionDays:days}]}},
    pullRequests:{nodes, pageInfo:{hasNextPage:!!next,endCursor:next}}
  };
}

test("counts each merged public external PR once, including new repositories on later pages", () => {
  const result = snapshot(cursor => cursor ? fixture([
    pr("upstream/new-repository", 1),pr("OWASP/legacy2mcp", 2)
  ]) : fixture([
    pr("OWASP/legacy2mcp", 2),pr("OWASP/legacy2mcp", 1),
    pr("private/hidden",1,"PRIVATE"),pr("org/hidden",2,"INTERNAL"),
    pr("barathkumar-17/my-repo",1),pr("Hexraei/CrownZero",3),
    pr("Hexraei/recall-agentathon",1),pr("Gokul-2k7/MythX",2),
    {...pr("user/open",3),mergedAt:null}
  ], "more"));
  assert.equal(result.pulls.length,3);
  assert.equal(result.counts.length,182);
  assert.equal(result.counts.at(-1),364);
  assert.equal(result.start,days.at(-182).date);
  assert.ok(result.pulls.some(p=>p.repo==="upstream/new-repository"));
});

test("an incomplete response cannot overwrite the last working snapshot", () => {
  assert.throws(()=>snapshot(()=>fixture([])));
  assert.throws(()=>snapshot(()=>fixture([pr("org/repo",1)], "stuck")));
  assert.throws(()=>snapshot(()=>({...fixture([pr("org/repo",1)]), contributionsCollection:null})));
});
