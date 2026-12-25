import { MatchStatus, OutcomeFilter, TeamColorKey } from "./api/types"

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export const PASSWORD_MIN_LENGTH = 8

export const OVERS_LIMIT = 20

export const TEAM_CODES: Record<string, string> = {
  india: 'IND',
  australia: 'AUS',
  england: 'ENG',
  'south africa': 'RSA',
  pakistan: 'PAK',
  'new zealand': 'NZ',
  'sri lanka': 'SL',
  bangladesh: 'BAN',
  afghanistan: 'AFG',
  'west indies': 'WI',
}

export const TEAM_COLORS: TeamColorKey[] = ['orchid', 'citrus', 'jade', 'violet', 'dust']

export const SUGGESTIONS: Record<MatchStatus, string[]> = {
  live: [
    "What's the equation?",
    "Who's the top scorer?",
    'How is this over going?',
    "Who's bowling well?",
  ],
  completed: ['What was the result?', 'Who were the top scorers?', 'Show the best bowling figures'],
  upcoming: ['When does the match start?', 'Who is playing?', "What's the match status?"],
}

export const CHAT_MAX_LENGTH = 240

export const MATCH_TABS = ['overview', 'balls', 'predict', 'leaderboard', 'chat', 'ask'] as const

export const FILTERS: Array<{ value: OutcomeFilter; label: string }> = [
  { value: 'all', label: 'All deliveries' },
  { value: 'boundaries', label: 'Boundaries' },
  { value: 'wickets', label: 'Wickets' },
]

export const MATCHES_KEY = 'matches'