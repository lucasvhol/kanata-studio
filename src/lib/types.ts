/**
 * Stable names for the generated bindings. Values received from Rust use the
 * `_Serialize` shapes; they are also valid as inputs.
 */
import type {
  Action_Serialize,
  AppProfile_Serialize,
  AppProgram_Serialize,
  Combo_Serialize,
  AtRisk as GenAtRisk,
  FrontApp as GenFrontApp,
  Intent_Deserialize,
  KanataInfo_Serialize,
  Layer_Serialize,
  LogLine as GenLogLine,
  Mod as GenMod,
  OpenProgram_Serialize,
  Problem_Serialize,
  Project_Serialize,
  RunnerEvent_Serialize,
  RunnerMode as GenRunnerMode,
  RunnerSnapshot_Serialize,
  RunnerState_Serialize,
  RunnerStatus_Serialize,
  SaveOutcome_Serialize,
  Settings_Serialize,
  Snapshot_Serialize,
  UpdateInfo as GenUpdateInfo,
} from './bindings';

export type UpdateInfo = GenUpdateInfo;
export type AppProfile = AppProfile_Serialize;
export type AppProgram = AppProgram_Serialize;
export type AtRisk = GenAtRisk;
export type FrontApp = GenFrontApp;
export type OpenProgram = OpenProgram_Serialize;
export type Action = Action_Serialize;
export type Combo = Combo_Serialize;
export type Intent = Intent_Deserialize;
export type Layer = Layer_Serialize;
export type Mod = GenMod;
export type Problem = Problem_Serialize;
export type Project = Project_Serialize;
export type Snapshot = Snapshot_Serialize;

export type ActionKind = Action['kind'];

export type KanataInfo = KanataInfo_Serialize;
export type LogLine = GenLogLine;
export type RunnerEvent = RunnerEvent_Serialize;
export type RunnerMode = GenRunnerMode;
export type RunnerSnapshot = RunnerSnapshot_Serialize;
export type RunnerState = RunnerState_Serialize;
export type RunnerStatus = RunnerStatus_Serialize;
export type SaveOutcome = SaveOutcome_Serialize;
export type Settings = Settings_Serialize;
