import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  const boards = await prisma.board.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    include: {
      standards: {
        where: { isActive: true },
        orderBy: { sortOrder: "desc" },
        include: {
          curricula: {
            where: { isActive: true },
            include: {
              subjects: {
                where: { deletedAt: null, isCustom: false },
                orderBy: { sortOrder: "asc" },
                include: {
                  units: {
                    where: { deletedAt: null },
                    orderBy: { unitNumber: "asc" },
                    include: {
                      chapters: {
                        where: { deletedAt: null },
                        orderBy: { chapterNumber: "asc" },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  return NextResponse.json({ boards });
}
