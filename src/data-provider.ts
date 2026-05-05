/**
 * Copyright (c) 2026 Custom Agile LLC. All rights reserved.
 */

import type { RallyContext } from '@customagile/widget-ai/types/rally-context';
import { wsapiQuery, wsapiCreate, wsapiUpdate } from '@customagile/widget-ai/data/wsapi';
import type { BulkCreateDataProvider, ReleaseRecord, StoryResult } from './types';

// ── Helper: resolve ref strings from the global scope ─────────────────

function refOf(val: string | { _ref: string; [key: string]: unknown }): string {
  return typeof val === 'string' ? val : val._ref;
}

// ── createRallyProvider ────────────────────────────────────────────────

export function createRallyProvider(ctx: RallyContext): BulkCreateDataProvider {
  return {
    async fetchReleases() {
      const projectRef = refOf(ctx.GlobalScope.Project);
      const workspaceRef = refOf(ctx.GlobalScope.Workspace);

      const results = await wsapiQuery('release', {
        fetch: 'ObjectID,Name,ReleaseStartDate,ReleaseDate,State',
        order: 'ReleaseDate DESC',
        pagesize: 200,
        project: projectRef || undefined,
        workspace: workspaceRef || undefined,
        projectScopeDown: ctx.GlobalScope.ProjectScopeDown,
      });

      return (results as Record<string, unknown>[]).map((r) => ({
        ObjectID: r.ObjectID as number,
        Name: r.Name as string,
        ReleaseStartDate: r.ReleaseStartDate as string,
        ReleaseDate: r.ReleaseDate as string,
        State: r.State as string,
        _ref: r._ref as string,
      }));
    },

    async createStories(names, releaseRef, scheduleState, projectRef, onProgress) {
      const resolvedProject = projectRef || refOf(ctx.GlobalScope.Project) || null;

      for (const name of names) {
        const trimmed = name.trim();
        if (!trimmed) continue;

        try {
          // Step 1: Create the story
          const fields: Record<string, unknown> = {
            Name: trimmed,
            ScheduleState: scheduleState,
          };
          if (resolvedProject) {
            fields.Project = { _ref: resolvedProject };
          }

          const created = await wsapiCreate('hierarchicalrequirement', fields as never);
          const record = created as Record<string, unknown>;
          const oid = record.ObjectID as number;

          // Step 2: Set the release (matches legacy _readAndUpdate pattern:
          // create first, then update the Release field separately)
          await wsapiUpdate('hierarchicalrequirement', oid, {
            Release: { _ref: releaseRef },
          } as never);

          onProgress({
            name: trimmed,
            status: 'success',
            formattedID: record.FormattedID as string | undefined,
            objectID: oid,
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          onProgress({
            name: trimmed,
            status: 'error',
            error: message,
          });
        }
      }
    },
  };
}
