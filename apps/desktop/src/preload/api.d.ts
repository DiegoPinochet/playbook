import type {
  AnalysisJob,
  AnalysisStartInput,
  AnalysisStatus,
  AnnotationCreateInput,
  AnnotationEntity,
  ClipCreateInput,
  ClipEntity,
  ClipUpdateInput,
  CreateCustomTagInput,
  MatchContext,
  MatchEntity,
  OpponentCreateInput,
  OpponentEntity,
  OpponentUpdateInput,
  PlayerActionReportRow,
  Roster,
  SettingsEntity,
  Sport,
  TagEntity,
  TeamEntity,
  UpdateTagGuideInput,
} from "@playbook/business-logic";

/** Analysis as the renderer sees it: what is on disk plus what the main process is doing. */
export type AnalysisState = AnalysisStatus & {
  /** Full path of the job folder, to paste into another agent. */
  folder: string | null;
  partsPrepared: number;
  /** Why the last preparation failed. Reported once. */
  error: string | null;
};

export type OpenAgentResult =
  | { opened: true }
  | { opened: false; reason: "not-set-up" | "network-path" };

type CreateMatchPayload = {
  platform: string;
  opponentSlug: string;
  opponentId: string;
  title: string;
  date: string | null;
  venue: string | null;
  sourceVideoPath: string;
};

type ExportClipPayload = {
  platform: string;
  opponentSlug: string;
  matchSlug: string;
  videoFileName: string;
  startSec: number;
  endSec: number;
};

type ExportPlaylistPayload = {
  platform: string;
  opponentSlug: string;
  matchSlug: string;
  videoFileName: string;
  segments: Array<{ startSec: number; endSec: number }>;
};

type ThumbnailPayload = {
  platform: string;
  opponentSlug: string;
  matchSlug: string;
  videoFileName: string;
  timestampSec: number;
  outputFileName: string;
};

export interface PlaybookApi {
  settings: {
    get(): Promise<SettingsEntity>;
    pickPlatformFolder(): Promise<string | null>;
    setPlatformFolder(folder: string): Promise<SettingsEntity>;
    setTourEnabled(enabled: boolean): Promise<SettingsEntity>;
  };
  opponents: {
    list(platform: string): Promise<OpponentEntity[]>;
    get(platform: string, id: string): Promise<OpponentEntity | null>;
    create(platform: string, input: OpponentCreateInput): Promise<OpponentEntity>;
    update(platform: string, input: OpponentUpdateInput): Promise<OpponentEntity>;
    delete(platform: string, id: string): Promise<void>;
  };
  matches: {
    list(platform: string, opponentSlug: string): Promise<MatchEntity[]>;
    get(platform: string, opponentSlug: string, matchId: string): Promise<MatchEntity | null>;
    create(payload: CreateMatchPayload): Promise<MatchEntity>;
    delete(platform: string, opponentSlug: string, matchId: string): Promise<void>;
    pickVideoFile(): Promise<string | null>;
  };
  clips: {
    list(platform: string, opponentSlug: string, matchSlug: string): Promise<ClipEntity[]>;
    create(
      platform: string,
      opponentSlug: string,
      matchSlug: string,
      input: ClipCreateInput
    ): Promise<ClipEntity>;
    update(
      platform: string,
      opponentSlug: string,
      matchSlug: string,
      input: ClipUpdateInput
    ): Promise<ClipEntity>;
    delete(
      platform: string,
      opponentSlug: string,
      matchSlug: string,
      clipId: string
    ): Promise<void>;
    listTags(platform: string): Promise<TagEntity[]>;
    createCustomTag(platform: string, input: CreateCustomTagInput): Promise<TagEntity>;
    updateTagGuide(platform: string, input: UpdateTagGuideInput): Promise<TagEntity>;
  };
  team: {
    get(platform: string): Promise<TeamEntity | null>;
    save(platform: string, team: TeamEntity): Promise<TeamEntity>;
  };
  analysis: {
    start(ctx: MatchContext, input: AnalysisStartInput): Promise<AnalysisJob>;
    cancel(ctx: MatchContext, jobId: string): Promise<void>;
    status(ctx: MatchContext): Promise<AnalysisState>;
    /** False when Claude Code isn't installed, or was never used in a terminal. */
    claudeCodeReady(): Promise<boolean>;
    openClaudeCode(ctx: MatchContext, jobId: string): Promise<OpenAgentResult>;
    showFolder(ctx: MatchContext, jobId: string): Promise<void>;
    retryPart(ctx: MatchContext, jobId: string, part: number): Promise<void>;
    finish(ctx: MatchContext, jobId: string): Promise<void>;
  };
  suggestions: {
    accept(ctx: MatchContext, id: string): Promise<{ clipId: string }>;
    dismiss(ctx: MatchContext, id: string): Promise<void>;
    restore(ctx: MatchContext, id: string): Promise<void>;
  };
  sports: {
    getPlatformSport(platform: string): Promise<Sport | null>;
    setPlatformSport(platform: string, sport: Sport): Promise<Sport>;
  };
  players: {
    list(platform: string, opponentSlug: string, matchSlug: string): Promise<Roster>;
    upsert(
      platform: string,
      opponentSlug: string,
      matchSlug: string,
      roster: Roster
    ): Promise<void>;
    report(
      platform: string,
      opponentSlug: string,
      matchSlug: string,
      playerNumbers: number[]
    ): Promise<PlayerActionReportRow[]>;
  };
  annotations: {
    list(platform: string, opponentSlug: string, matchSlug: string): Promise<AnnotationEntity[]>;
    save(
      platform: string,
      opponentSlug: string,
      matchSlug: string,
      input: AnnotationCreateInput
    ): Promise<AnnotationEntity>;
    delete(platform: string, opponentSlug: string, matchSlug: string, id: string): Promise<void>;
  };
  video: {
    exportClip(payload: ExportClipPayload): Promise<string | null>;
    exportPlaylist(payload: ExportPlaylistPayload): Promise<string | null>;
    thumbnail(payload: ThumbnailPayload): Promise<string>;
    probeDuration(absolutePath: string): Promise<number>;
  };
}

declare global {
  interface Window {
    api: PlaybookApi;
  }
}

export {};
