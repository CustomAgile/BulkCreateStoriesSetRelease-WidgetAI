/**
 * Copyright (c) 2026 Custom Agile LLC. All rights reserved.
 */

import React, { useState, useEffect, useCallback, useId } from 'react';
import '@customagile/widget-ai/styles/rally-app-tokens.css';

import type { RallyContext } from '@customagile/widget-ai/types/rally-context';
import { AppHeader } from '@customagile/widget-ai/components/AppHeader';
import { EditModePanel, SettingRow } from '@customagile/widget-ai/components/EditModePanel';
import { useWidgetSettings, defineWidgetSettings } from '@customagile/widget-ai/components/settings';

import type { BulkCreateDataProvider, BulkCreateSettings, ReleaseRecord, StoryResult } from './types';

// ── Constants ──────────────────────────────────────────────────────────

const SCHEDULE_STATE_OPTIONS = ['Defined', 'In-Progress', 'Completed', 'Accepted'];

const SETTINGS_DEFAULTS = defineWidgetSettings<BulkCreateSettings>({
  defaultScheduleState: 'Defined',
  defaultProjectRef: '',
});

// ── Helpers ────────────────────────────────────────────────────────────

export function parseStoryNames(raw: string): string[] {
  return raw.split('\n').map((s) => s.trim()).filter((s) => s.length > 0);
}

function formatDate(iso: string): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function releaseLabel(r: ReleaseRecord): string {
  return `${r.Name} (${formatDate(r.ReleaseStartDate)} – ${formatDate(r.ReleaseDate)})`;
}

// ── Sub-components (used once, inlined) ───────────────────────────────

function StoryInput({ value, onChange, disabled }: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const count = parseStoryNames(value).length;
  return (
    <div>
      <label htmlFor={id} style={labelStyle}>
        Story names
        {count > 0 && (
          <span style={{ marginLeft: 8, fontWeight: 400, color: 'var(--ca-text-tertiary)' }}>
            ({count} {count === 1 ? 'story' : 'stories'})
          </span>
        )}
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        rows={10}
        placeholder={'Enter one story name per line:\nBuild login page\nAdd password reset flow\nSet up CI pipeline'}
        aria-label="Story names — one per line"
        style={{
          width: '100%', boxSizing: 'border-box', padding: '8px 10px',
          fontFamily: 'var(--ca-font-family)', fontSize: 'var(--ca-font-size-sm)',
          color: 'var(--ca-text-primary)', backgroundColor: 'var(--ca-surface-raised)',
          border: '1px solid var(--ca-border-default)', borderRadius: 'var(--ca-radius-sm)',
          resize: 'vertical', lineHeight: 1.6, outline: 'none',
          opacity: disabled ? 0.6 : 1, cursor: disabled ? 'not-allowed' : 'text',
        }}
        onFocus={(e) => { e.target.style.borderColor = 'var(--ca-border-focus)'; }}
        onBlur={(e) => { e.target.style.borderColor = 'var(--ca-border-default)'; }}
      />
      <div style={hintStyle}>One name per line. Blank lines are ignored.</div>
    </div>
  );
}

function ReleaseSelector({ releases, value, onChange, loading, disabled }: {
  releases: ReleaseRecord[];
  value: number | null;
  onChange: (oid: number | null) => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} style={labelStyle}>Target release</label>
      {loading ? (
        <div style={{ fontSize: 'var(--ca-font-size-sm)', color: 'var(--ca-text-tertiary)', padding: '6px 0' }}>
          Loading releases...
        </div>
      ) : (
        <select
          id={id}
          value={value ?? ''}
          onChange={(e) => { const v = e.target.value; onChange(v ? Number(v) : null); }}
          disabled={disabled}
          aria-label="Target release"
          style={{
            width: '100%', boxSizing: 'border-box', padding: '6px 8px',
            fontFamily: 'var(--ca-font-family)', fontSize: 'var(--ca-font-size-sm)',
            color: 'var(--ca-text-primary)', backgroundColor: 'var(--ca-surface-raised)',
            border: '1px solid var(--ca-border-default)', borderRadius: 'var(--ca-radius-sm)',
            cursor: disabled || loading ? 'not-allowed' : 'pointer',
            opacity: disabled || loading ? 0.6 : 1,
          }}
        >
          <option value="">-- Select a release --</option>
          {releases.map((r) => (
            <option key={r.ObjectID} value={r.ObjectID}>{releaseLabel(r)}</option>
          ))}
        </select>
      )}
    </div>
  );
}

function ProgressBar({ completed, total }: { completed: number; total: number }) {
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 'var(--ca-font-size-sm)', color: 'var(--ca-text-secondary)' }}>
        <span>Creating stories…</span>
        <span>{completed} / {total}</span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={completed}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-label={`Creating stories: ${completed} of ${total}`}
        style={{ width: '100%', height: 8, backgroundColor: 'var(--ca-border-default)', borderRadius: 'var(--ca-radius-xs)', overflow: 'hidden' }}
      >
        <div style={{ width: `${pct}%`, height: '100%', backgroundColor: 'var(--ca-status-blue, #0284C7)', borderRadius: 'var(--ca-radius-xs)', transition: 'width 0.2s ease' }} />
      </div>
    </div>
  );
}

const STATUS_SYMBOL: Record<StoryResult['status'], string> = { pending: '○', creating: '…', success: '✓', error: '✗' };
const STATUS_COLOR: Record<StoryResult['status'], string> = {
  pending: 'var(--ca-text-tertiary)', creating: 'var(--ca-text-secondary)',
  success: 'var(--ca-status-green, #16A34A)', error: 'var(--ca-status-red, #DC2626)',
};
const STATUS_LABEL: Record<StoryResult['status'], string> = { pending: 'Pending', creating: 'Creating', success: 'Created', error: 'Failed' };

function ResultSummary({ results, inProgress }: { results: StoryResult[]; inProgress: boolean }) {
  if (results.length === 0) return null;
  const successCount = results.filter((r) => r.status === 'success').length;
  const errorCount = results.filter((r) => r.status === 'error').length;
  return (
    <div aria-live="polite" aria-atomic="false">
      {!inProgress && (
        <div style={{ marginBottom: 12, fontWeight: 600, fontSize: 'var(--ca-font-size-sm)', color: errorCount > 0 ? 'var(--ca-status-red, #DC2626)' : 'var(--ca-text-primary)' }}>
          {errorCount > 0
            ? `${successCount} created, ${errorCount} failed`
            : `${successCount} ${successCount === 1 ? 'story' : 'stories'} created`}
        </div>
      )}
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
        {results.map((r, i) => (
          <li
            key={i}
            style={{
              display: 'flex', alignItems: 'flex-start', gap: 8, padding: '4px 0',
              fontSize: 'var(--ca-font-size-sm)',
              borderBottom: i < results.length - 1 ? '1px solid var(--ca-border-subtle, var(--ca-border-default))' : 'none',
            }}
          >
            <span aria-label={STATUS_LABEL[r.status]} style={{ color: STATUS_COLOR[r.status], fontWeight: 700, flexShrink: 0, minWidth: 16, textAlign: 'center' }}>
              {STATUS_SYMBOL[r.status]}
            </span>
            <span style={{ flex: 1, color: 'var(--ca-text-primary)', wordBreak: 'break-word' }}>{r.name}</span>
            {r.status === 'success' && r.formattedID && (
              <span style={{ color: 'var(--ca-text-link, #0284C7)', flexShrink: 0 }}>{r.formattedID}</span>
            )}
            {r.status === 'error' && (
              <span style={{ color: 'var(--ca-status-red, #DC2626)', fontSize: 'var(--ca-font-size-xs)', flexShrink: 0, maxWidth: '50%', textAlign: 'right', wordBreak: 'break-word' }} title={r.error}>
                {r.error}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── App component ──────────────────────────────────────────────────────

interface AppProps {
  rallyContext: RallyContext;
  data: BulkCreateDataProvider;
}

type RunState = 'idle' | 'running' | 'done';

export default function App({ rallyContext, data }: AppProps) {
  const { settings, updateSetting, updateSettings } = useWidgetSettings<BulkCreateSettings>(
    rallyContext,
    SETTINGS_DEFAULTS,
  );

  // ── Release list ───────────────────────────────────────────────────
  const [releases, setReleases] = useState<ReleaseRecord[]>([]);
  const [releasesLoading, setReleasesLoading] = useState(true);
  const [releasesError, setReleasesError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setReleasesLoading(true);
    setReleasesError(null);
    data.fetchReleases()
      .then((r) => { if (!cancelled) { setReleases(r); setReleasesLoading(false); } })
      .catch((err) => {
        if (!cancelled) {
          setReleasesError(err instanceof Error ? err.message : 'Failed to load releases');
          setReleasesLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, [data]);

  // ── Form state ─────────────────────────────────────────────────────
  const [storyText, setStoryText] = useState('');
  const [selectedReleaseOid, setSelectedReleaseOid] = useState<number | null>(null);

  // Auto-select the active release once releases are loaded
  useEffect(() => {
    if (releasesLoading || releases.length === 0 || selectedReleaseOid !== null) return;
    const now = new Date();
    const active = releases.find(
      (r) => r.State === 'Active' && new Date(r.ReleaseStartDate) <= now && new Date(r.ReleaseDate) >= now,
    );
    if (active) setSelectedReleaseOid(active.ObjectID);
  }, [releases, releasesLoading, selectedReleaseOid]);

  // ── Creation run state ─────────────────────────────────────────────
  const [runState, setRunState] = useState<RunState>('idle');
  const [results, setResults] = useState<StoryResult[]>([]);

  const storyNames = parseStoryNames(storyText);
  const completedCount = results.filter((r) => r.status === 'success' || r.status === 'error').length;
  const selectedRelease = releases.find((r) => r.ObjectID === selectedReleaseOid) ?? null;

  const handleCreate = useCallback(async () => {
    if (runState === 'running' || storyNames.length === 0 || !selectedRelease) return;

    setRunState('running');
    setResults(storyNames.map((name) => ({ name, status: 'pending' as const })));

    await data.createStories(
      storyNames,
      selectedRelease._ref,
      settings.defaultScheduleState ?? 'Defined',
      settings.defaultProjectRef || null,
      (result) => {
        setResults((prev) => {
          const idx = prev.findIndex((r) => r.name === result.name && r.status !== 'success' && r.status !== 'error');
          if (idx === -1) return prev;
          const next = [...prev];
          next[idx] = result;
          return next;
        });
      },
    );

    setRunState('done');
  }, [runState, storyNames, selectedRelease, data, settings.defaultScheduleState, settings.defaultProjectRef]);

  const handleReset = () => {
    setRunState('idle');
    setResults([]);
    setStoryText('');
  };

  const canCreate = runState !== 'running' && storyNames.length > 0 && selectedReleaseOid !== null && !releasesLoading;

  // ── EditMode ───────────────────────────────────────────────────────
  if (rallyContext.isEditMode) {
    return (
      <EditModePanel
        appName="Bulk Create Stories — Set Release"
        version="0.1.0"
        appSlug="bulk-create-stories-set-release"
        settings={settings as unknown as Record<string, unknown>}
        onSave={(dirty) => updateSettings(dirty as Partial<BulkCreateSettings>)}
        onClose={() => { /* Rally controls EditMode exit */ }}
      >
        <SettingRow label="Default Schedule State" settingKey="defaultScheduleState">
          <select
            value={settings.defaultScheduleState ?? 'Defined'}
            onChange={(e) => updateSetting('defaultScheduleState', e.target.value)}
            style={fieldStyle}
          >
            {SCHEDULE_STATE_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </SettingRow>

        <SettingRow label="Default Project Ref" settingKey="defaultProjectRef">
          <input
            type="text"
            value={settings.defaultProjectRef ?? ''}
            onChange={(e) => updateSetting('defaultProjectRef', e.target.value)}
            placeholder="Leave blank to use current project scope"
            style={fieldStyle}
          />
          <div style={{ marginTop: 4, fontSize: 'var(--ca-font-size-xs)', color: 'var(--ca-text-tertiary)' }}>
            e.g. /project/12345. Leave blank to use the current scope.
          </div>
        </SettingRow>
      </EditModePanel>
    );
  }

  // ── Normal view ────────────────────────────────────────────────────
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', fontFamily: 'var(--ca-font-family)', backgroundColor: 'var(--ca-surface-page)', color: 'var(--ca-text-primary)', overflow: 'hidden' }}>
      <AppHeader
        title="Bulk Create Stories — Set Release"
        help={{
          content: (
            <>
              <p>
                Enter one story name per line, select a target release, and click{' '}
                <strong>Create Stories</strong>. Each story is created in Rally and immediately
                assigned to the selected release.
              </p>
              <p>Blank lines are ignored. Stories are created sequentially — progress is shown as each story is processed.</p>
              <p>Use Edit Mode to configure the default schedule state for new stories.</p>
              <p style={{ color: 'var(--ca-status-red, #DC2626)', fontWeight: 600 }}>
                Warning: this widget creates real Rally artifacts. Use with care in production workspaces.
              </p>
            </>
          ),
        }}
      />

      <div style={{ flex: 1, overflow: 'auto', padding: 'var(--ca-space-4)' }}>
        {releasesError && (
          <div role="alert" style={{ marginBottom: 'var(--ca-space-3)', padding: 'var(--ca-space-2)', backgroundColor: 'var(--ca-status-red-bg, rgba(220,38,38,0.08))', color: 'var(--ca-status-red, #DC2626)', borderRadius: 'var(--ca-radius-sm)', fontSize: 'var(--ca-font-size-sm)' }}>
            ⚠ Could not load releases: {releasesError}
          </div>
        )}

        <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          {/* Left column — inputs */}
          <div style={{ flex: '1 1 320px', minWidth: 280, maxWidth: 560 }}>
            <StoryInput value={storyText} onChange={setStoryText} disabled={runState === 'running'} />

            <div style={{ marginTop: 16 }}>
              <ReleaseSelector
                releases={releases}
                value={selectedReleaseOid}
                onChange={setSelectedReleaseOid}
                loading={releasesLoading}
                disabled={runState === 'running'}
              />
            </div>

            <div style={{ marginTop: 20, display: 'flex', gap: 10 }}>
              {runState !== 'done' ? (
                <button
                  onClick={handleCreate}
                  disabled={!canCreate}
                  aria-disabled={!canCreate}
                  style={{
                    padding: '8px 20px', fontFamily: 'var(--ca-font-family)', fontSize: 'var(--ca-font-size-sm)',
                    fontWeight: 600, color: '#FFFFFF', backgroundColor: 'var(--ca-color-primary, #0284C7)',
                    border: 'none', borderRadius: 'var(--ca-radius-sm)', transition: 'background-color 0.15s',
                    opacity: canCreate ? 1 : 0.5, cursor: canCreate ? 'pointer' : 'not-allowed',
                  }}
                >
                  {runState === 'running'
                    ? 'Creating…'
                    : `Create ${storyNames.length > 0 ? storyNames.length : ''} ${storyNames.length === 1 ? 'Story' : 'Stories'}`.trim()}
                </button>
              ) : (
                <button
                  onClick={handleReset}
                  style={{ padding: '8px 20px', fontFamily: 'var(--ca-font-family)', fontSize: 'var(--ca-font-size-sm)', fontWeight: 600, color: 'var(--ca-text-primary)', backgroundColor: 'var(--ca-surface-raised)', border: '1px solid var(--ca-border-default)', borderRadius: 'var(--ca-radius-sm)', cursor: 'pointer' }}
                >
                  Create more
                </button>
              )}
            </div>

            {runState === 'running' && results.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <ProgressBar completed={completedCount} total={results.length} />
              </div>
            )}
          </div>

          {/* Right column — results */}
          {results.length > 0 && (
            <div style={{ flex: '1 1 280px', minWidth: 240, borderLeft: '1px solid var(--ca-border-default)', paddingLeft: 24 }}>
              <div style={{ marginBottom: 10, fontSize: 'var(--ca-font-size-sm)', fontWeight: 600, color: 'var(--ca-text-secondary)' }}>
                Results
              </div>
              <ResultSummary results={results} inProgress={runState === 'running'} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Shared style tokens ────────────────────────────────────────────────

const labelStyle: React.CSSProperties = {
  display: 'block',
  marginBottom: 6,
  fontSize: 'var(--ca-font-size-sm)',
  fontWeight: 600,
  color: 'var(--ca-text-secondary)',
};

const hintStyle: React.CSSProperties = {
  marginTop: 4,
  fontSize: 'var(--ca-font-size-xs)',
  color: 'var(--ca-text-tertiary)',
};

const fieldStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '4px 8px',
  fontSize: 'var(--ca-font-size-sm)',
  color: 'var(--ca-text-primary)',
  backgroundColor: 'var(--ca-surface-raised)',
  border: '1px solid var(--ca-border-default)',
  borderRadius: 'var(--ca-radius-xs)',
};
