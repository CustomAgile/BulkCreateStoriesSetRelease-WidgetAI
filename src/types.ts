/**
 * Copyright (c) 2026 Custom Agile LLC. All rights reserved.
 */

import type { WidgetSettings } from '@customagile/widget-ai/components/settings';

// ── App settings ───────────────────────────────────────────────────────

export interface BulkCreateSettings extends WidgetSettings {
  /** Default schedule state for newly created stories */
  defaultScheduleState: string;
  /** Default project ref for newly created stories (empty = use current scope) */
  defaultProjectRef: string;
}

// ── Domain types ───────────────────────────────────────────────────────

/** A Rally release option for display in the picker. */
export interface ReleaseRecord {
  ObjectID: number;
  Name: string;
  ReleaseStartDate: string;
  ReleaseDate: string;
  State: string;
  _ref: string;
}

/** Outcome of a single story creation attempt. */
export type StoryResultStatus = 'pending' | 'creating' | 'success' | 'error';

export interface StoryResult {
  name: string;
  status: StoryResultStatus;
  formattedID?: string;
  objectID?: number;
  error?: string;
}

// ── DataProvider interface ─────────────────────────────────────────────

export interface BulkCreateDataProvider {
  /**
   * Fetch all releases in scope (scoped to the current project).
   */
  fetchReleases(): Promise<ReleaseRecord[]>;

  /**
   * Create a batch of user stories.
   * Calls the callback after each story completes (success or error) so the
   * UI can update progress incrementally.
   *
   * @param names         Story names to create
   * @param releaseRef    WSAPI _ref of the target release (e.g. "/release/12345")
   * @param scheduleState ScheduleState to set (e.g. "Defined")
   * @param projectRef    Optional project _ref override; falls back to current scope
   * @param onProgress    Called after each story with its result
   */
  createStories(
    names: string[],
    releaseRef: string,
    scheduleState: string,
    projectRef: string | null,
    onProgress: (result: StoryResult) => void,
  ): Promise<void>;
}
