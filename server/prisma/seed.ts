import "dotenv/config";
import prisma from "../src/config/prisma.ts";

async function main() {
    await prisma.match.upsert({
        where: { slug: "demo" },
        update: {},
        create: {
            slug: "demo",
            name: "India vs Australia",
            team1: "India",
            team2: "Australia",
            status: "LIVE",
            currentInnings: 1,
            innings: {
                create: [
                    {
                        inningsNumber: 1,
                        battingTeam: "India",
                        bowlingTeam: "Australia",
                        status: "IN_PROGRESS"
                    }
                ]
            }
        }
    });

    await prisma.match.upsert({
        where: { slug: "match-2" },
        update: {},
        create: {
            slug: "match-2",
            name: "England vs South Africa",
            team1: "England",
            team2: "South Africa",
            status: "UPCOMING",
            currentInnings: 1
        }
    });

    await prisma.match.upsert({
        where: { slug: "match-3" },
        update: {},
        create: {
            slug: "match-3",
            name: "Pakistan vs New Zealand",
            team1: "Pakistan",
            team2: "New Zealand",
            status: "COMPLETED",
            currentInnings: 2
        }
    });

    console.log("Sample matches seeded successfully");
}

main().catch(console.error).finally(async () => {
    await prisma.$disconnect();
});