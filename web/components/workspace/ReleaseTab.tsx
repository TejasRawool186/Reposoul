'use client';

import React from 'react';
import Link from 'next/link';

interface Props {
  repository: string;
  hasBlueprint: boolean;
  headCommit: string | null;
  currentBranch: string | null;
}

function Step({ n, title, description, done }: { n: number; title: string; description: string; done?: boolean }) {
  return (
    <div className="flex gap-4">
      <div className={`flex-shrink-0 h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold border ${
        done ? 'bg-success/20 border-success text-success' : 'bg-elevated border-border text-text-muted'
      }`}>
        {done ? '✓' : n}
      </div>
      <div className="flex-1 pb-4 border-b border-border last:border-0">
        <p className={`text-sm font-medium ${done ? 'text-text-muted line-through' : 'text-text-primary'}`}>{title}</p>
        <p className="text-xs text-text-muted mt-0.5">{description}</p>
      </div>
    </div>
  );
}

export function ReleaseTab({ repository, hasBlueprint, headCommit, currentBranch }: Props) {
  const [owner, repo] = repository.split('/');

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-sm font-semibold text-text-primary">Release Checklist</h2>
        <p className="text-xs text-text-muted mt-0.5">Steps to contribute your revival back to the community</p>
      </div>

      {/* Checklist */}
      <div className="bg-surface border border-border rounded-lg p-4 flex flex-col gap-3">
        <Step n={1} title="Review the revival blueprint"
          description="Check all action items and risk items are addressed"
          done={hasBlueprint} />
        <Step n={2} title="Run validation checks"
          description="All high-severity checks must pass before contributing" />
        <Step n={3} title="Commit your changes"
          description={headCommit ? `HEAD: ${headCommit.slice(0, 12)} on ${currentBranch ?? 'unknown'}` : 'No commits yet'} />
        <Step n={4} title="Fork the original repository"
          description={`Fork ${repository} to your GitHub account`} />
        <Step n={5} title="Open a pull request"
          description="Create a PR describing your revival changes" />
        <Step n={6} title="Update the blueprint"
          description="Mark completed action items and add your PR link" />
      </div>

      {/* Links */}
      <div className="flex flex-wrap gap-3">
        <a href={`https://github.com/${repository}/fork`} target="_blank" rel="noopener noreferrer"
          className="text-xs px-3 py-1.5 rounded border border-border text-text-secondary hover:border-primary/40 hover:text-primary transition-colors">
          Fork on GitHub
        </a>
        <a href={`https://github.com/${repository}/compare`} target="_blank" rel="noopener noreferrer"
          className="text-xs px-3 py-1.5 rounded border border-border text-text-secondary hover:border-primary/40 hover:text-primary transition-colors">
          Compare &amp; PR
        </a>
        <Link href={`/blueprint/${owner}/${repo}`}
          className="text-xs px-3 py-1.5 rounded border border-border text-text-secondary hover:border-primary/40 hover:text-primary transition-colors">
          View Blueprint
        </Link>
      </div>

      {/* Info box */}
      <div className="bg-elevated border border-border rounded-lg p-4 text-xs text-text-muted leading-relaxed">
        <p className="font-semibold text-text-secondary mb-1">About contributing</p>
        <p>REPOSOUL helps you revive abandoned repositories. When you're ready to contribute back,
        fork the original project, push your revival changes, and open a pull request. Include a
        description of what was revived and reference any open issues the revival addresses.</p>
      </div>
    </div>
  );
}
