/**
 * Copyright (c) 2026 Custom Agile LLC. All rights reserved.
 */

import { DEFAULT_RALLY_CONTEXT } from '@customagile/widget-ai/types/rally-context';
import type { RallyContext } from '@customagile/widget-ai/types/rally-context';
import type { BulkCreateDataProvider, ReleaseRecord, StoryResult } from './types';

// ── Mock releases ──────────────────────────────────────────────────────

const MOCK_RELEASES: ReleaseRecord[] = [
  {
    ObjectID: 5001,
    Name: 'Q2 2026',
    ReleaseStartDate: '2026-04-01T00:00:00.000Z',
    ReleaseDate: '2026-06-30T00:00:00.000Z',
    State: 'Active',
    _ref: '/release/5001',
  },
  {
    ObjectID: 5002,
    Name: 'Q3 2026',
    ReleaseStartDate: '2026-07-01T00:00:00.000Z',
    ReleaseDate: '2026-09-30T00:00:00.000Z',
    State: 'Planning',
    _ref: '/release/5002',
  },
  {
    ObjectID: 5003,
    Name: 'Q4 2026',
    ReleaseStartDate: '2026-10-01T00:00:00.000Z',
    ReleaseDate: '2026-12-31T00:00:00.000Z',
    State: 'Planning',
    _ref: '/release/5003',
  },
  {
    ObjectID: 4999,
    Name: 'Q1 2026',
    ReleaseStartDate: '2026-01-01T00:00:00.000Z',
    ReleaseDate: '2026-03-31T00:00:00.000Z',
    State: 'Released',
    _ref: '/release/4999',
  },
];

// ── In-memory story counter for mock FormattedIDs ─────────────────────

let _nextOid = 90001;
let _nextFid = 901;

// ── Mock provider ─────────────────────────────────────────────────────

export const mockProvider: BulkCreateDataProvider = {
  async fetchReleases() {
    // Simulate a slight network delay so the picker shows the loading state
    await delay(300);
    return [...MOCK_RELEASES];
  },

  async createStories(names, releaseRef, scheduleState, _projectRef, onProgress) {
    for (const name of names) {
      const trimmed = name.trim();
      if (!trimmed) continue;

      // Simulate network latency per story
      await delay(400 + Math.random() * 200);

      // Simulate an occasional error on the last item when there are many
      const isError = names.length >= 5 && name === names[names.length - 1] && Math.random() < 0.3;

      if (isError) {
        onProgress({
          name: trimmed,
          status: 'error',
          error: 'WSAPI Create Error: Project is required (mock simulation)',
        });
      } else {
        const oid = _nextOid++;
        const fid = `US${_nextFid++}`;
        console.log(
          `[mock] Created story ${fid} "${trimmed}" in release ${releaseRef} state=${scheduleState}`,
        );
        onProgress({
          name: trimmed,
          status: 'success',
          formattedID: fid,
          objectID: oid,
        });
      }
    }
  },
};

// ── Mock context ──────────────────────────────────────────────────────

export const mockContext: RallyContext = {
  ...DEFAULT_RALLY_CONTEXT,
  User: {
    _ref: '/user/999',
    DisplayName: 'Mock User',
    EmailAddress: 'mock@example.com',
    UserName: 'mockuser',
    ObjectID: 999,
  },
  WidgetName: 'Bulk Create Stories — Set Release',
  WidgetUUID: 'mock-bulk-create-uuid',
  isEditMode: false,
  Settings: {
    defaultScheduleState: 'Defined',
    defaultProjectRef: '',
  },
};

// ── Utility ───────────────────────────────────────────────────────────

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Re-export StoryResult for test convenience
export type { StoryResult };
