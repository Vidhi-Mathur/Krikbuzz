import { LucideIcon } from "lucide-react"
import { MATCH_TABS } from "../constant"

export type TeamColorKey = 'orchid' | 'jade' | 'violet' | 'dust' | 'citrus'

export interface Team {
  id: string
  name: string
  nickname: string
  shortName: string
  colorKey: TeamColorKey
}

export type MatchStatus = 'live' | 'upcoming' | 'completed'

export type MatchFormat = 'T20' | 'ODI' | 'Test'

export type OutcomeKind = 'dot' | 'runs' | 'four' | 'six' | 'wicket' | 'wide' | 'noball' | 'bye' | 'legbye'

export interface BallEvent {
  /** Monotonic match-wide sequence used for `since` replay. */
  seq: number
  matchId: string
  inningsId: string
  inningsNumber: 1 | 2
  over: number
  /** Clock-style label, e.g. "16.4" or "7.2wd". */
  overLabel: string
  /** Short chip label: 0–6, W, wd, nb, lb, b. */
  label: string
  runs: number
  batRuns: number
  extraRuns: number
  outcome: OutcomeKind
  isLegal: boolean
  isWicket: boolean
  batter: string
  bowler: string
  text: string
  wicketText?: string
  scoreAfter: { runs: number; wickets: number; overs: string }
  timestamp: string
}

export interface BatterLine {
  id: string
  name: string
  runs: number
  balls: number
  fours: number
  sixes: number
  strikeRate: number
  out: boolean
  dismissal: string | null
  atCrease: boolean
  onStrike: boolean
}

export interface BowlingLine {
  id: string
  name: string
  overs: string
  balls: number
  runs: number
  wickets: number
  maidens: number
  wides: number
  noBalls: number
  economy: number
  bowling: boolean
}

export interface Extras {
  wides: number
  noBalls: number
  byes: number
  legByes: number
  total: number
}

export interface OverSummary {
  over: number
  runs: number
  wickets: number
  legalBalls: number
  complete: boolean
  balls: BallEvent[]
}

/** Compact innings shape carried by a match (no full scorecard). */
export interface InningsSummary {
  id: string
  number: 1 | 2
  battingTeamId: string
  bowlingTeamId: string
  runs: number
  wickets: number
  legalBalls: number
  oversLabel: string
  oversLimit: number
  runRate: number
  extrasTotal: number
  target: number | null
  runsNeeded: number | null
  ballsRemaining: number | null
  requiredRunRate: number | null
  status: 'live' | 'completed'
  resultText: string | null
  atCrease: BatterLine[]
  bowler: BowlingLine | null
  lastWicket: string | null
}

export interface Match {
  id: string
  slug?: string
  league: string | null
  matchNumber: string | null
  title: string
  format: MatchFormat | null
  venue: string | null
  city: string | null
  status: MatchStatus
  startTime: string
  statusText: string
  resultText: string | null
  toss: string | null
  teams: [Team, Team]
  /** Chronological: index 0 is always the first innings. Empty for upcoming matches. */
  innings: InningsSummary[]
  currentInningsNumber: 1 | 2 | null
}

export type PredictionBucket = '0-5' | '6-10' | '11+'
export type PredictionStatus = 'pending' | 'locked' | 'settled'

export interface Prediction {
  id: string
  matchId: string
  inningsId: string
  inningsNumber: 1 | 2
  overNumber: number
  bucket: PredictionBucket
  status: PredictionStatus
  points: number | null
  actualRuns: number | null
  createdAt: string
  settledAt: string | null
}

export interface PredictionInput {
  innings: number
  over: number
  bucket: PredictionBucket
}

export interface LeaderboardEntry {
  rank: number
  userId: string
  name: string
  points: number
  correct: number
  isCurrentUser?: boolean
}

export interface LeaderboardResponse {
  entries: LeaderboardEntry[]
  updatedAt: string
}

export interface ChatMessage {
  id: string
  matchId: string
  authorId: string | null
  author: string
  body: string
  createdAt: string
}

export interface AskAnswer {
  answer: string
  available: boolean
  disclaimer: string | null
  answeredAt: string
}

export interface AskMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
  available?: boolean
  disclaimer?: string | null
}

export interface User {
  id: string
  name: string
  email: string
  role?: string
}

export interface AuthResponse {
  user: User
  token?: string
}

/** Messages carried by the live match WebSocket feed. */
export type FeedEvent =
  | { type: 'ball'; matchId: string; ball: BallEvent; match?: Match | null }
  | { type: 'commentary'; matchId: string; ballId: string; seq: number; content: string }
  | { type: 'match_update'; matchId: string; match: Match }
  | { type: 'chat'; matchId: string; message: ChatMessage }
  | { type: 'over_scored'; matchId: string; inningsNumber: number; overNumber: number; totalRuns: number }
  | { type: 'prediction'; matchId: string; prediction: Prediction }

export type FeedStatus = 'idle' | 'connecting' | 'live' | 'reconnecting' | 'offline'

export interface MatchSocketHandlers {
  onEvent: (event: FeedEvent) => void
  onStatus: (status: FeedStatus) => void
  /** Deliveries replayed via REST after a reconnect so none are missed. */
  onReplay?: (balls: BallEvent[]) => void
}

export interface MatchSocketHandle {
  close: () => void
}

export interface ApiErrorOptions {
  code?: string
  retryAfterMs?: number
  fieldErrors?: Record<string, string>
}

export type OutcomeFilter = 'all' | 'boundaries' | 'wickets'

export interface OverGroup {
  over: number
  runs: number
  wickets: number
  complete: boolean
  balls: BallEvent[]
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
}

export interface DropdownItem {
  id: string
  label: React.ReactNode
  description?: React.ReactNode
  icon?: LucideIcon
  selected?: boolean
  onSelect?: () => void
  tone?: 'default' | 'danger'
  separatorBefore?: boolean
}

export interface TriggerProps {
  ref: React.Ref<HTMLButtonElement>
  onClick: () => void
  onKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => void
  'aria-haspopup': 'menu'
  'aria-expanded': boolean
  'aria-controls': string
}

export interface TabLinkItem {
  href: string
  label: string
  icon?: LucideIcon
  active: boolean
}

export interface BallsState {
  balls: BallEvent[]
  lastSeq: number
}

export interface SignupValues {
  name: string
  email: string
  password: string
}

export interface LoginValues {
  email: string
  password: string
}

export interface AuthContextValue {
  user: User | null
  status: AuthStatus
  login: (input: { email: string; password: string }) => Promise<User>
  signup: (input: { name: string; email: string; password: string }) => Promise<User>
  logout: () => void
}

export interface MatchRoomContextValue {
  matchId: string
  match: Match | null
  matches: Match[]
  matchesError: unknown
  isMatchLoading: boolean
  notFound: boolean
  balls: BallEvent[]
  ballsError: unknown
  isBallsLoading: boolean
  initialBallSeq: number | null
  feedStatus: FeedStatus
  predictions: Prediction[]
  registerPrediction: (prediction: Prediction) => void
  refresh: () => void
}

export interface BackendInningsDto {
  id: string
  inningsNumber: number
  battingTeam: string
  bowlingTeam: string
  runs: number
  wickets: number
  legalBalls: number
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | string
}

export interface BackendMatchDto {
  id: string
  slug?: string
  name: string
  team1: string
  team2: string
  status: 'UPCOMING' | 'LIVE' | 'COMPLETED' | string
  currentInnings?: number
  lastSeq?: number
  createdAt: string
  updatedAt?: string
  innings?: BackendInningsDto[]
}

export interface BackendBallDto {
  id?: string
  matchId: string
  inningsId: string
  seq: number
  overNumber: number
  deliveryNumber?: number
  batsman: string
  bowler: string
  batsmanRuns: number
  extras: number
  totalRuns: number
  extraType: 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE' | 'PENALTY' | string | null
  isLegal: boolean
  isWicket: boolean
  wicketType: string | null
  createdAt: string
  inningsNumber?: number
  innings?: {
    inningsNumber: number
  } | null
  commentary?: {
    content: string | null
    status?: string
  } | null
}

export interface BackendPredictionDto {
  id: string
  matchId: string
  inningsId: string
  inningsNumber: number
  overNumber: number
  bucket: 'RUNS_0_5' | 'RUNS_6_10' | 'RUNS_11_PLUS' | PredictionBucket | string
  points: number | null
  actualRuns?: number | null
  status?: PredictionStatus
  createdAt: string
  scoredAt: string | null
}

export interface BackendChatDto {
  id: string
  matchId?: string
  text: string
  createdAt: string
  user: {
    id: string
    name: string
  }
}

export interface BackendLeaderboardEntryDto {
  rank: number
  userId: string
  name?: string | null
  points: number
  correct?: number
}

export type Feedback = { tone: 'rate' | 'moderation' | 'error'; message: string }

export type MatchTab = (typeof MATCH_TABS)[number]

export type BadgeTone = 'neutral' | 'orchid' | 'jade' | 'violet' | 'citrus' | 'dust' | 'outline'

export type ButtonVariant = 'primary' | 'jade' | 'outline' | 'ghost' | 'subtle'
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon'

export type AuthStatus = 'loading' | 'authenticated' | 'guest'