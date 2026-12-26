import prisma from "../config/prisma.ts";

export const findMatchById = async (idOrSlug: string) => {
    return prisma.match.findFirst({
        where: {
            OR: [{ id: idOrSlug }, { slug: idOrSlug }]
        }
    });
};

export const fetchMatchWithInnings = async (matchId: string) => {
    return prisma.match.findUnique({
        where: { id: matchId },
        include: {
            innings: {
                orderBy: {
                    inningsNumber: "asc"
                },
                select: {
                    id: true,
                    inningsNumber: true,
                    battingTeam: true,
                    bowlingTeam: true,
                    runs: true,
                    wickets: true,
                    legalBalls: true,
                    status: true
                }
            }
        }
    });
};
