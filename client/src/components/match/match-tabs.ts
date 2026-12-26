import { MatchTab } from "@/lib/api/types"
import { MATCH_TABS } from "@/lib/constant"

export function parseMatchTab(value: string | string[] | null | undefined): MatchTab {
    const raw = Array.isArray(value) ? value[0] : value
     return (MATCH_TABS as readonly string[]).includes(raw ?? '') ? (raw as MatchTab) : 'overview'
}

export function matchTabHref(matchId: string, tab: MatchTab): string {
    return tab === 'overview' ? `/matches/${matchId}` : `/matches/${matchId}?tab=${tab}`
}

export function matchTabQuery(tab: MatchTab): string {
    return tab === 'overview' ? '' : `?tab=${tab}`
}
