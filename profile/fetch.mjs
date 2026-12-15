// Reads public GitHub data via the GraphQL API and saves it to profile/data/github.json.
// Without GITHUB_TOKEN it prints a message and exits cleanly (exit code 0).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(await readFile(join(ROOT, 'profile/config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('GITHUB_TOKEN is not set: skipping fetch. The renderer will use clearly labelled sample data.');
  process.exit(0);
}

async function gql(query, variables = {}) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`GitHub API responded with HTTP ${res.status}`);
  const json = await res.json();
  if (json.errors?.length && !json.data) throw new Error(json.errors.map((e) => e.message).join('; '));
  return json.data;
}

const USER_QUERY = `
query($login:String!, $from:DateTime!, $to:DateTime!) {
  user(login:$login) {
    login
    followers { totalCount }
    repositories(ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) { totalCount }
    pullRequests { totalCount }
    issues { totalCount }
    contributionsCollection(from:$from, to:$to) {
      totalCommitContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount weekday } }
      }
    }
    repos: repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, orderBy:{field:PUSHED_AT, direction:DESC}) {
      nodes {
        name stargazerCount
        languages(first: 10, orderBy:{field:SIZE, direction:DESC}) { edges { size node { name color } } }
      }
    }
  }
}`;

const REPO_QUERY = `
query($owner:String!, $name:String!) {
  repository(owner:$owner, name:$name) {
    description
    stargazerCount
    primaryLanguage { name color }
  }
}`;

try {
  const now = new Date();
  const from = new Date(now); from.setFullYear(from.getFullYear() - 1);
  const data = await gql(USER_QUERY, { login: config.username, from: from.toISOString(), to: now.toISOString() });
  const u = data.user;
  if (!u) throw new Error(`User ${config.username} not found`);

  // Total commits across all years (one query per calendar year since the account was created is
  // heavy, so the lifetime figure uses the sum of yearly commit contributions).
  const created = await gql('query($l:String!){user(login:$l){createdAt}}', { l: config.username });
  const startYear = new Date(created.user.createdAt).getUTCFullYear();
  let totalCommits = 0;
  for (let y = startYear; y <= now.getUTCFullYear(); y++) {
    const d = await gql(
      'query($l:String!,$f:DateTime!,$t:DateTime!){user(login:$l){contributionsCollection(from:$f,to:$t){totalCommitContributions}}}',
      { l: config.username, f: `${y}-01-01T00:00:00Z`, t: y === now.getUTCFullYear() ? now.toISOString() : `${y}-12-31T23:59:59Z` },
    );
    totalCommits += d.user.contributionsCollection.totalCommitContributions;
  }

  const days = u.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
  const stars = u.repos.nodes.reduce((s, r) => s + r.stargazerCount, 0);

  const langMap = new Map();
  for (const r of u.repos.nodes) {
    for (const e of r.languages.edges) {
      const cur = langMap.get(e.node.name) ?? { name: e.node.name, color: e.node.color, size: 0 };
      cur.size += e.size;
      langMap.set(e.node.name, cur);
    }
  }
  const languages = [...langMap.values()].sort((a, b) => b.size - a.size);

  const projects = [];
  for (const p of config.projects) {
    const [owner, name] = p.repo.split('/');
    try {
      const d = await gql(REPO_QUERY, { owner, name });
      const r = d.repository;
      projects.push({
        repo: p.repo,
        found: !!r,
        description: r?.description ?? null,
        language: r?.primaryLanguage?.name ?? null,
        languageColor: r?.primaryLanguage?.color ?? null,
        stars: r?.stargazerCount ?? null,
      });
    } catch (err) {
      projects.push({ repo: p.repo, found: false, description: null, language: null, languageColor: null, stars: null });
    }
  }

  const out = {
    fetchedAt: now.toISOString(),
    username: u.login,
    stats: {
      commits: totalCommits,
      pullRequests: u.pullRequests.totalCount,
      issues: u.issues.totalCount,
      stars,
      repos: u.repositories.totalCount,
      followers: u.followers.totalCount,
    },
    calendar: {
      total: u.contributionsCollection.contributionCalendar.totalContributions,
      days: days.map((d) => ({ date: d.date, count: d.contributionCount, weekday: d.weekday })),
    },
    languages,
    projects,
  };

  await mkdir(join(ROOT, 'profile/data'), { recursive: true });
  await writeFile(join(ROOT, 'profile/data/github.json'), JSON.stringify(out, null, 2));
  console.log(`Saved profile/data/github.json (${days.length} days, ${languages.length} languages).`);
} catch (err) {
  // Never print the token; report only the message.
  console.error(`Fetch failed: ${String(err.message).replaceAll(token, '***')}`);
  console.error('Keeping any previously saved data; the renderer will fall back to sample data if none exists.');
  process.exit(0);
}
