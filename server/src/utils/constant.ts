import type { DeliveryOutcome } from "./type.ts";

export const outcomes: {
    weight: number;
    outcome: DeliveryOutcome;
}[] = [
    {
        weight: 30,
        outcome: {
            batsmanRuns: 0,
            extras: 0,
            totalRuns: 0,
            isLegal: true,
            isWicket: false,
            extraType: null,
            wicketType: null
        }
    },
    {
        weight: 32,
        outcome: {
            batsmanRuns: 1,
            extras: 0,
            totalRuns: 1,
            isLegal: true,
            isWicket: false,
            extraType: null,
            wicketType: null
        }
    },
    {
        weight: 10,
        outcome: {
            batsmanRuns: 2,
            extras: 0,
            totalRuns: 2,
            isLegal: true,
            isWicket: false,
            extraType: null,
            wicketType: null
        }
    },
    {
        weight: 2,
        outcome: {
            batsmanRuns: 3,
            extras: 0,
            totalRuns: 3,
            isLegal: true,
            isWicket: false,
            extraType: null,
            wicketType: null
        }
    },
    {
        weight: 13,
        outcome: {
            batsmanRuns: 4,
            extras: 0,
            totalRuns: 4,
            isLegal: true,
            isWicket: false,
            extraType: null,
            wicketType: null
        }
    },
    {
        weight: 6,
        outcome: {
            batsmanRuns: 6,
            extras: 0,
            totalRuns: 6,
            isLegal: true,
            isWicket: false,
            extraType: null,
            wicketType: null
        }
    },
    {
        weight: 3,
        outcome: {
            batsmanRuns: 0,
            extras: 1,
            totalRuns: 1,
            isLegal: false,
            isWicket: false,
            extraType: "WIDE",
            wicketType: null
        }
    },
    {
        weight: 2,
        outcome: {
            batsmanRuns: 0,
            extras: 1,
            totalRuns: 1,
            isLegal: false,
            isWicket: false,
            extraType: "NO_BALL",
            wicketType: null
        }
    },
    {
        weight: 2,
        outcome: {
            batsmanRuns: 0,
            extras: 0,
            totalRuns: 0,
            isLegal: true,
            isWicket: true,
            extraType: null,
            wicketType: "BOWLED"
        }
    }
];

export const bucketMap = {
    "0-5": "RUNS_0_5",
    "6-10": "RUNS_6_10",
    "11+": "RUNS_11_PLUS"
} as const;

export const OVERS_PER_INNINGS = 20;

export const TEAM_ROSTERS: Record<string, { batters: string[]; bowlers: string[] }> = {
    India: {
        batters: [
            "Rohit Sharma",
            "Yashasvi Jaiswal",
            "Virat Kohli",
            "Suryakumar Yadav",
            "Rishabh Pant",
            "Hardik Pandya",
            "Ravindra Jadeja",
            "Axar Patel",
            "Kuldeep Yadav",
            "Jasprit Bumrah",
            "Arshdeep Singh"
        ],
        bowlers: [
            "Jasprit Bumrah",
            "Arshdeep Singh",
            "Hardik Pandya",
            "Axar Patel",
            "Kuldeep Yadav"
        ]
    },
    Australia: {
        batters: [
            "Travis Head",
            "Mitchell Marsh",
            "Glenn Maxwell",
            "Marcus Stoinis",
            "Tim David",
            "Josh Inglis",
            "Matthew Wade",
            "Pat Cummins",
            "Mitchell Starc",
            "Adam Zampa",
            "Josh Hazlewood"
        ],
        bowlers: [
            "Mitchell Starc",
            "Josh Hazlewood",
            "Pat Cummins",
            "Adam Zampa",
            "Glenn Maxwell"
        ]
    },
    England: {
        batters: [
            "Phil Salt",
            "Jos Buttler",
            "Will Jacks",
            "Jonny Bairstow",
            "Harry Brook",
            "Liam Livingstone",
            "Moeen Ali",
            "Sam Curran",
            "Jofra Archer",
            "Adil Rashid",
            "Mark Wood"
        ],
        bowlers: [
            "Jofra Archer",
            "Mark Wood",
            "Sam Curran",
            "Adil Rashid",
            "Moeen Ali"
        ]
    },
    "South Africa": {
        batters: [
            "Quinton de Kock",
            "Reeza Hendricks",
            "Aiden Markram",
            "Heinrich Klaasen",
            "David Miller",
            "Tristan Stubbs",
            "Marco Jansen",
            "Keshav Maharaj",
            "Kagiso Rabada",
            "Anrich Nortje",
            "Tabraiz Shamsi"
        ],
        bowlers: [
            "Kagiso Rabada",
            "Anrich Nortje",
            "Marco Jansen",
            "Keshav Maharaj",
            "Tabraiz Shamsi"
        ]
    },
    Pakistan: {
        batters: [
            "Mohammad Rizwan",
            "Babar Azam",
            "Fakhar Zaman",
            "Usman Khan",
            "Iftikhar Ahmed",
            "Shadab Khan",
            "Imad Wasim",
            "Shaheen Afridi",
            "Naseem Shah",
            "Haris Rauf",
            "Mohammad Amir"
        ],
        bowlers: [
            "Shaheen Afridi",
            "Naseem Shah",
            "Haris Rauf",
            "Shadab Khan",
            "Imad Wasim"
        ]
    },
    "New Zealand": {
        batters: [
            "Finn Allen",
            "Devon Conway",
            "Kane Williamson",
            "Daryl Mitchell",
            "Glenn Phillips",
            "Mark Chapman",
            "Mitchell Santner",
            "Tim Southee",
            "Lockie Ferguson",
            "Trent Boult",
            "Ish Sodhi"
        ],
        bowlers: [
            "Trent Boult",
            "Tim Southee",
            "Lockie Ferguson",
            "Mitchell Santner",
            "Ish Sodhi"
        ]
    }
};

export const getTeamRoster = (teamName: string) => {
    const known = TEAM_ROSTERS[teamName];
    if (known) return known;
    return {
        batters: Array.from({ length: 11 }, (_, idx) => `${teamName} Batter ${idx + 1}`),
        bowlers: Array.from({ length: 5 }, (_, idx) => `${teamName} Bowler ${idx + 1}`)
    };
};

export const RATE_LIMIT_WINDOW_MS = 10_000;
export const RATE_LIMIT_MAX_MESSAGES = 5;

export const LINK_PATTERN = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|in|xyz|io|link|bet)\b)/i;

export const BLOCKED_TERMS = [
    "idiot",
    "stupid",
    "moron",
    "scam",
    "spam",
    "fixed",
    "match fixing",
    "betting",
    "abuse",
    "hate",
    "loser",
    "trash",
    "shut up",
    "fuck",
    "shit",
    "bitch",
    "bastard",
    "asshole"
];

export const bowlerCreditedDismissals = [
    "BOWLED",
    "CAUGHT",
    "CAUGHT_AND_BOWLED",
    "LBW",
    "STUMPED",
    "HIT_WICKET",
];
