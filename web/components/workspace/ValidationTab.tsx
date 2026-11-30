'use client';

import React, { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ErrorBanner } from '@/components/ui/ErrorBanner';
import { SoulMascot } from '@/components/SoulMascot';
import { useToken } from '@/lib/token-context';
import { formatScore } from '@/lib/format';
import { triggerHaptic } from '@/lib/haptics';

interface ValidationCheck {
  name: string;
  pass: boolean;
  severity: 'high' | 'medium' | 'low';
  detail: string;
}

interface ValidationResult {
  repository: string;
  score: number;
  checks: ValidationCheck[];
  passed: number;
  failed: number;
}

interface Props {
  repository: string;
}

export function ValidationTab({ repository }: Props) {
  const { token } = useToken();
  const [result, setResult]   = useState<ValidationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  async function runValidation() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/validate?repo=${encodeURIComponent(repository)}`, {
        headers: { 'x-github-token': token },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Validation failed');
      setResult(data);
      triggerHaptic(data.failed === 0 ? 'success' : 'warning');
    } catch (e: any) {
      triggerHaptic('error');
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function severityColor(s: string) {
    switch (s) {
      case 'high':   return 'text-error';
      case 'medium': return 'text-warning';
      default:       return 'text-text-muted';
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-text-primary">Revival Validation</h2>
          <p className="text-xs text-text-muted mt-0.5">Check repository readiness against revival standards</p>
        </div>
        <Button onClick={runValidation} loading={loading} size="sm">
          Run Validation
        </Button>
      </div>

      {error && (
        <ErrorBanner
          title="Validation request failed"
          error={error}
          onRetry={runValidation}
        />
      )}

      {loading && (
        <div className="flex justify-center py-8">
          <SoulMascot state="guardian" size="md" label="Checking Standards" message="Evaluating repository checks…" />
        </div>
      )}

      {result && !loading && (
        <div className="flex flex-col gap-4">
          <div className="bg-surface border border-border rounded-lg p-4 flex items-center gap-4">
            <div className={`text-3xl font-bold font-mono ${result.score >= 60 ? 'text-success' : result.score >= 40 ? 'text-warning' : 'text-error'}`}>
              {formatScore(result.score)}
            </div>
            <div>
              <p className="text-sm font-medium text-text-primary">
                {result.passed}/{result.checks.length} checks passed
              </p>
              <p className="text-xs text-text-muted font-mono">{result.repository}</p>
            </div>
          </div>

          <div className="bg-surface border border-border rounded-lg divide-y divide-border">
            {result.checks.map(check => (
              <div key={check.name} className="flex items-start gap-3 px-4 py-3">
                {check.pass ? (
                  <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" aria-label="Passed" />
                ) : (
                  <XCircle className={`w-4 h-4 shrink-0 mt-0.5 ${severityColor(check.severity)}`} aria-label="Failed" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-text-primary">{check.name}</p>
                  <p className="text-xs text-text-secondary mt-0.5">{check.detail}</p>
                </div>
                {!check.pass && (
                  <span className={`text-xs font-mono flex-shrink-0 ${severityColor(check.severity)}`}>
                    {check.severity}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {!result && !loading && !error && (
        <div className="text-center py-12 border border-dashed border-border rounded-lg flex flex-col items-center gap-3">
          <SoulMascot state="guardian" size="md" />
          <p className="text-text-secondary text-sm">Click Run Validation to check revival standards</p>
        </div>
      )}
    </div>
  );
}
