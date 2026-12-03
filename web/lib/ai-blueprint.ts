const OWNER_REPO_PART_RE = /^[A-Za-z0-9_.-]+$/;
const GROQ_MODEL = 'openai/gpt-oss-20b';

const PRIORITY_FILES = [
  'requirements.txt',
  'package.json',
  'pyproject.toml',
  'go.mod',
  'Cargo.toml',
  'README.md',
  'readme.md',
  'app.py',
  'main.py',
  'server.py',
  'index.ts',
  'index.js',
];

const VALID_PHASES = new Set(['immediate', 'short-term', 'medium-term', 'long-term']);
const VALID_EFFORTS = new Set(['hours', 'days', 'weeks']);
const VALID_CATEGORIES = new Set([
  'security',
  'testing',
  'dependency',
  'ci-cd',
  'documentation',
  'refactor',
  'community',
]);
const VALID_SEVERITIES = new Set(['critical', 'high', 'medium', 'low']);
const VALID_PROBS = new Set(['high', 'medium', 'low']);

interface LightweightContext {
  description: string;
  language: string;
  topics: string[];
  defaultBranch: string;
  rootFiles: string[];
  sampledFiles: Array<{ name: string; excerpt: string }>;
}

function buildGitHubHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github.v3+json',
    'User-Agent': 'REPOSOUL-Blueprint-AI',
  };
  const resolved = token?.trim() || process.env.GITHUB_TOKEN?.trim();
  if (resolved) {
    headers.Authorization = `Bearer ${resolved}`;
  }
  return headers;
}

async function fetchLightweightRepoContext(
  owner: string,
  repo: string,
  githubToken?: string,
): Promise<LightweightContext> {
  const headers = buildGitHubHeaders(githubToken);

  const [repoRes, contentsRes] = await Promise.allSettled([
    fetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers,
      signal: AbortSignal.timeout(3500),
    }),
    fetch(`https://api.github.com/repos/${owner}/${repo}/contents`, {
      headers,
      signal: AbortSignal.timeout(3500),
    }),
  ]);

  let description = '';
  let language = '';
  let topics: string[] = [];
  let defaultBranch = 'main';

  if (repoRes.status === 'fulfilled' && repoRes.value.ok) {
    const meta = await repoRes.value.json();
    description = typeof meta.description === 'string' ? meta.description : '';
    language = typeof meta.language === 'string' ? meta.language : '';
    topics = Array.isArray(meta.topics) ? meta.topics.slice(0, 10) : [];
    if (typeof meta.default_branch === 'string' && meta.default_branch) {
      defaultBranch = meta.default_branch;
    }
  }

  let rootFiles: string[] = [];
  let fileEntries: Array<{ name: string; type: string; download_url?: string | null }> = [];

  if (contentsRes.status === 'fulfilled' && contentsRes.value.ok) {
    const rawList = await contentsRes.value.json();
    if (Array.isArray(rawList)) {
      fileEntries = rawList
        .filter((e) => e && typeof e.name === 'string')
        .map((e) => ({ name: e.name, type: String(e.type ?? 'file'), download_url: e.download_url }));
      rootFiles = fileEntries.slice(0, 35).map((e) => (e.type === 'dir' ? `${e.name}/` : e.name));
    }
  }

  const chosen = PRIORITY_FILES.filter((name) =>
    fileEntries.some((f) => f.type === 'file' && f.name === name),
  ).slice(0, 4);

  const rawHeaders: Record<string, string> = { 'User-Agent': 'REPOSOUL-Blueprint-AI' };
  const resolvedToken = githubToken?.trim() || process.env.GITHUB_TOKEN?.trim();
  if (resolvedToken) rawHeaders.Authorization = `Bearer ${resolvedToken}`;

  const sampledResults = await Promise.allSettled(
    chosen.map(async (name) => {
      const entry = fileEntries.find((f) => f.name === name);
      const url =
        entry?.download_url && entry.download_url.startsWith('https://raw.githubusercontent.com/')
          ? entry.download_url
          : `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(defaultBranch)}/${encodeURIComponent(name)}`;
      const res = await fetch(url, {
        headers: rawHeaders,
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) return null;
      const text = await res.text();
      return { name, excerpt: text.slice(0, 1800) };
    }),
  );

  const sampledFiles = sampledResults
    .map((r) => (r.status === 'fulfilled' ? r.value : null))
    .filter((x): x is { name: string; excerpt: string } => Boolean(x && x.excerpt.trim()));

  return {
    description,
    language,
    topics,
    defaultBranch,
    rootFiles,
    sampledFiles,
  };
}

export async function personalizeBlueprintWithGroq<T extends Record<string, any>>(
  blueprint: T,
  repositorySlug: string,
  githubToken?: string,
): Promise<T & { aiEnhanced: boolean; aiModel?: string; aiContextFiles?: string[] }> {
  const groqApiKey = process.env.GROQ_API_KEY?.trim();
  if (!groqApiKey) {
    return { ...blueprint, aiEnhanced: false, aiContextFiles: [] };
  }

  const parts = repositorySlug.split('/');
  if (parts.length !== 2) {
    return { ...blueprint, aiEnhanced: false, aiContextFiles: [] };
  }
  const [owner, repo] = parts;
  if (!OWNER_REPO_PART_RE.test(owner) || !OWNER_REPO_PART_RE.test(repo)) {
    return { ...blueprint, aiEnhanced: false, aiContextFiles: [] };
  }

  try {
    const ctx = await fetchLightweightRepoContext(owner, repo, githubToken);

    const promptPayload = {
      repository: repositorySlug,
      language: ctx.language || 'Unknown',
      description: ctx.description || 'None provided',
      topics: ctx.topics,
      rootFiles: ctx.rootFiles,
      sampledFiles: ctx.sampledFiles,
      scores: blueprint.scores,
      recommendation: blueprint.recommendation,
      effortEstimate: blueprint.effortEstimate,
      dependencyUpgrades: Array.isArray(blueprint.dependencyUpgrades)
        ? blueprint.dependencyUpgrades.slice(0, 12)
        : [],
    };

    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqApiKey}`,
      },
      signal: AbortSignal.timeout(9500),
      body: JSON.stringify({
        model: GROQ_MODEL,
        temperature: 0.2,
        max_tokens: 1800,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'You are a senior software architect creating actionable, repository-specific revival plans. Use ONLY files, frameworks, and dependencies present in the provided repository context. Never invent file names or fake vulnerabilities. Return strict valid JSON only.',
          },
          {
            role: 'user',
            content: `Analyze this lightweight repository snapshot and produce a personalized, concrete engineering checklist & risk addendum for reviving ${repositorySlug}.

Repository Context JSON:
${JSON.stringify(promptPayload)}

Return strictly JSON with this shape:
{
  "executiveSummaryAddendum": "2 crisp sentences summarizing what this specific app does based on README/files and the exact highest-impact modernization focus.",
  "actionItems": [
    {
      "title": "Concrete repo-specific task title (max 70 chars)",
      "description": "Actionable technical step referencing actual files/libraries observed (e.g. requirements.txt, app.py, package.json, Flask, yt-dlp, etc.).",
      "priority": 1,
      "phase": "immediate",
      "effort": "hours",
      "category": "dependency"
    }
  ],
  "extraRisks": [
    {
      "title": "Repo-specific technical or operational risk",
      "description": "Specific failure mode observed from stack/files",
      "severity": "medium",
      "probability": "medium",
      "impact": "Concrete runtime or maintenance impact",
      "mitigation": "Concrete technical fix",
      "category": "technical"
    }
  ]
}

Rules:
- Generate 6 to 9 actionItems spread across phases ("immediate", "short-term", "medium-term", "long-term") and priorities 1..4.
- Every task must feel custom-written for ${repositorySlug}, not generic boilerplate.
- Valid effort values: "hours" | "days" | "weeks".
- Valid category values: "security" | "testing" | "dependency" | "ci-cd" | "documentation" | "refactor" | "community".
- Include 0 to 2 high-signal extraRisks only if genuinely supported by the sampled files/stack.`,
          },
        ],
      }),
    });

    if (!res.ok) {
      return { ...blueprint, aiEnhanced: false, aiContextFiles: ctx.sampledFiles.map((f) => f.name) };
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content || typeof content !== 'string') {
      return { ...blueprint, aiEnhanced: false, aiContextFiles: ctx.sampledFiles.map((f) => f.name) };
    }

    const parsed = JSON.parse(content);
    const aiActionsRaw = Array.isArray(parsed?.actionItems) ? parsed.actionItems : [];

    const sanitizedActions = aiActionsRaw
      .filter((a: any) => a && typeof a.title === 'string' && typeof a.description === 'string')
      .slice(0, 10)
      .map((a: any, idx: number) => {
        const prioNum = Number(a.priority);
        const priority = Number.isInteger(prioNum) && prioNum >= 1 && prioNum <= 5 ? prioNum : Math.min(4, Math.floor(idx / 2) + 1);
        const phase = VALID_PHASES.has(a.phase) ? a.phase : priority === 1 ? 'immediate' : priority === 2 ? 'short-term' : priority === 3 ? 'medium-term' : 'long-term';
        const effort = VALID_EFFORTS.has(a.effort) ? a.effort : 'hours';
        const category = VALID_CATEGORIES.has(a.category) ? a.category : 'refactor';

        return {
          id: `A${String(idx + 1).padStart(3, '0')}`,
          title: a.title.trim().slice(0, 100),
          description: a.description.trim().slice(0, 320),
          priority,
          phase,
          effort,
          category,
          done: false,
        };
      });

    if (sanitizedActions.length < 4) {
      return { ...blueprint, aiEnhanced: false, aiContextFiles: ctx.sampledFiles.map((f) => f.name) };
    }

    const existingRisks = Array.isArray(blueprint.riskRegister) ? [...blueprint.riskRegister] : [];
    const extraRisksRaw = Array.isArray(parsed?.extraRisks) ? parsed.extraRisks : [];
    for (const r of extraRisksRaw.slice(0, 2)) {
      if (!r || typeof r.title !== 'string' || typeof r.description !== 'string') continue;
      if (existingRisks.some((er: any) => er.title?.toLowerCase() === r.title.toLowerCase())) continue;
      existingRisks.push({
        id: `R${String(existingRisks.length + 1).padStart(3, '0')}`,
        title: r.title.trim().slice(0, 100),
        description: r.description.trim().slice(0, 280),
        severity: VALID_SEVERITIES.has(r.severity) ? r.severity : 'medium',
        probability: VALID_PROBS.has(r.probability) ? r.probability : 'medium',
        impact: typeof r.impact === 'string' ? r.impact.trim().slice(0, 220) : 'Potential runtime degradation if unaddressed.',
        mitigation: typeof r.mitigation === 'string' ? r.mitigation.trim().slice(0, 240) : 'Verify and patch in immediate phase.',
        category: typeof r.category === 'string' ? r.category : 'technical',
      });
    }

    const addendum =
      typeof parsed?.executiveSummaryAddendum === 'string' && parsed.executiveSummaryAddendum.trim()
        ? `\n\nArchitecture Context: ${parsed.executiveSummaryAddendum.trim()}`
        : '';

    return {
      ...blueprint,
      executiveSummary: `${blueprint.executiveSummary ?? ''}${addendum}`.trim(),
      actionItems: sanitizedActions,
      riskRegister: existingRisks,
      aiEnhanced: true,
      aiModel: GROQ_MODEL,
      aiContextFiles: ctx.sampledFiles.map((f) => f.name),
    };
  } catch {
    return { ...blueprint, aiEnhanced: false, aiContextFiles: [] };
  }
}

