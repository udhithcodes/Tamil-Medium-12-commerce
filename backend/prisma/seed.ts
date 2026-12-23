import { PrismaClient, Medium, SubjectEngineType } from "@prisma/client";

const prisma = new PrismaClient();

const COMMERCE_UNITS = [
  {
    unitNumber: 1,
    title: "Unit 1: Management Process",
    titleTamil: "அலகு 1: மேலாண்மைச் செயல்முறை",
    chapters: [
      { chapterNumber: 1, title: "Principles of Management", titleTamil: "பாடம் 1: மேலாண்மை தத்துவங்கள்" },
      { chapterNumber: 2, title: "Functions of Management", titleTamil: "பாடம் 2: மேலாண்மை செயல்பாடுகள்" },
      { chapterNumber: 3, title: "Management by Objectives (MBO) and MBE", titleTamil: "பாடம் 3: குறியிலக்கு மேலாண்மை மற்றும் விதிவிலக்கு மேலாண்மை" },
    ],
  },
  {
    unitNumber: 2,
    title: "Unit 2: Financial Markets I",
    titleTamil: "அலகு 2: நிதிச் சந்தைகள் I",
    chapters: [
      { chapterNumber: 4, title: "Introduction to Financial Markets", titleTamil: "பாடம் 4: நிதிச் சந்தை ஓர் அறிமுகம்" },
      { chapterNumber: 5, title: "Capital Market", titleTamil: "பாடம் 5: மூலதனச் சந்தை" },
      { chapterNumber: 6, title: "Money Market", titleTamil: "பாடம் 6: பணச் சந்தை" },
    ],
  },
  {
    unitNumber: 3,
    title: "Unit 3: Financial Markets II",
    titleTamil: "அலகு 3: நிதிச் சந்தைகள் II",
    chapters: [
      { chapterNumber: 7, title: "Stock Exchange", titleTamil: "பாடம் 7: பங்கு மாற்றகம்" },
      { chapterNumber: 8, title: "Securities and Exchange Board of India (SEBI)", titleTamil: "பாடம் 8: இந்தியப் பத்திர மற்றும் மாற்றகங்களின் வாரியம்" },
    ],
  },
  {
    unitNumber: 4,
    title: "Unit 4: Human Resource Management",
    titleTamil: "அலகு 4: மனித வள மேலாண்மை",
    chapters: [
      { chapterNumber: 9, title: "Fundamentals of HRM", titleTamil: "பாடம் 9: மனித வள மேம்பாட்டின் அடிப்படைகள்" },
      { chapterNumber: 10, title: "Recruitment Methods", titleTamil: "பாடம் 10: ஆள்சேர்ப்பு முறைகள்" },
      { chapterNumber: 11, title: "Employee Selection Process", titleTamil: "பாடம் 11: பணியாளரை தேர்ந்தெடுத்தல்" },
      { chapterNumber: 12, title: "Employee Training Method", titleTamil: "பாடம் 12: பணியாளர் பயிற்சி முறை" },
    ],
  },
  {
    unitNumber: 5,
    title: "Unit 5: Elements of Marketing",
    titleTamil: "அலகு 5: சந்தையிடுகையின் கூறுகள்",
    chapters: [
      { chapterNumber: 13, title: "Concept of Market and Marketer", titleTamil: "பாடம் 13: சந்தை மற்றும் சந்தையிடுகையாளர்" },
      { chapterNumber: 14, title: "Marketing and Marketing Mix", titleTamil: "பாடம் 14: சந்தையிடுகை மற்றும் சந்தையிடுகையின் கலவை" },
      { chapterNumber: 15, title: "Recent Trends in Marketing", titleTamil: "பாடம் 15: சந்தையிடுதல் நவீன போக்கு" },
    ],
  },
  {
    unitNumber: 6,
    title: "Unit 6: Consumer Protection",
    titleTamil: "அலகு 6: நுகர்வோர் பாதுகாப்பு",
    chapters: [
      { chapterNumber: 16, title: "Consumerism", titleTamil: "பாடம் 16: நுகர்வோரியல்" },
      { chapterNumber: 17, title: "Rights, Duties & Responsibilities of Consumers", titleTamil: "பாடம் 17: நுகர்வோர் உரிமைகள், கடமைகள் மற்றும் பொறுப்புகள்" },
      { chapterNumber: 18, title: "Grievance Redressal Mechanism", titleTamil: "பாடம் 18: குறை தீர்ப்பு செயல்முறை" },
    ],
  },
  {
    unitNumber: 7,
    title: "Unit 7: Business Environment",
    titleTamil: "அலகு 7: வணிகச் சூழல்",
    chapters: [
      { chapterNumber: 19, title: "Environmental Factors", titleTamil: "பாடம் 19: சுற்றுச் சூழல் காரணிகள்" },
      { chapterNumber: 20, title: "Liberalization, Privatization & Globalization", titleTamil: "பாடம் 20: தாரளமயமாக்கல், தனியார்மயமாக்கல், உலகமயமாக்கல்" },
    ],
  },
  {
    unitNumber: 8,
    title: "Unit 8: Business Laws (Acts)",
    titleTamil: "அலகு 8: வணிகச் சட்டங்கள்",
    chapters: [
      { chapterNumber: 21, title: "The Sale of Goods Act, 1930", titleTamil: "பாடம் 21: சரக்கு விற்பனைச் சட்டம் 1930" },
      { chapterNumber: 22, title: "The Negotiable Instruments Act, 1881", titleTamil: "பாடம் 22: மாற்றுமுறை ஆவணச் சட்டம்" },
    ],
  },
  {
    unitNumber: 9,
    title: "Unit 9: Entrepreneurship Development",
    titleTamil: "அலகு 9: தொழில்முனைவு மேம்பாடு",
    chapters: [
      { chapterNumber: 23, title: "Elements of Entrepreneurship", titleTamil: "பாடம் 23: தொழில் முனைவுக்கான அடிப்படை கூறுகள்" },
      { chapterNumber: 24, title: "Types of Entrepreneurs", titleTamil: "பாடம் 24: தொழில் முனைவோர்களின் வகைகள்" },
      { chapterNumber: 25, title: "Government Schemes for Entrepreneurial Development", titleTamil: "பாடம் 25: தொழில் முனைவோருக்கான அரசின் திட்டங்கள்" },
    ],
  },
  {
    unitNumber: 10,
    title: "Unit 10: Company Law & Secretarial Practice",
    titleTamil: "அலகு 10: நிறுமச் சட்டம் மற்றும் செயலியல் நடைமுறை",
    chapters: [
      { chapterNumber: 26, title: "Companies Act, 2013", titleTamil: "பாடம் 26: நிறுமச் சட்டம்" },
      { chapterNumber: 27, title: "Company Management", titleTamil: "பாடம் 27: நிறும மேலாண்மை" },
      { chapterNumber: 28, title: "Company Secretary", titleTamil: "பாடம் 28: நிறுமச் செயலர்" },
    ],
  },
];

async function main() {
  console.log("Seeding AI Study Companion (Class 12 Commerce — 10 Units, 28 Chapters)...");

  const tnBoard = await prisma.board.upsert({
    where: { code: "TN_STATE_BOARD" },
    update: { name: "Tamil Nadu State Board", nameTamil: "தமிழ்நாடு மாநிலப் பாடத்திட்டம்" },
    create: {
      code: "TN_STATE_BOARD",
      name: "Tamil Nadu State Board",
      nameTamil: "தமிழ்நாடு மாநிலப் பாடத்திட்டம்",
      country: "IN",
    },
  });

  const class12 = await prisma.standard.upsert({
    where: { boardId_code: { boardId: tnBoard.id, code: "CLASS_12" } },
    update: { name: "Class 12 (Higher Secondary)", nameTamil: "வகுப்பு 12 (மேல்நிலை இரண்டாம் ஆண்டு)" },
    create: {
      boardId: tnBoard.id,
      code: "CLASS_12",
      name: "Class 12 (Higher Secondary)",
      nameTamil: "வகுப்பு 12 (மேல்நிலை இரண்டாம் ஆண்டு)",
      sortOrder: 12,
    },
  });

  for (const medium of [Medium.TAMIL, Medium.ENGLISH]) {
    const curriculum = await prisma.curriculum.upsert({
      where: {
        standardId_medium_year: {
          standardId: class12.id,
          medium,
          year: "2026-2027",
        },
      },
      update: {},
      create: {
        standardId: class12.id,
        medium,
        year: "2026-2027",
      },
    });

    const subjectCode = `COMMERCE_12_${medium}`;
    let subjectRecord = await prisma.subject.findFirst({
      where: { curriculumId: curriculum.id, code: subjectCode },
    });

    if (!subjectRecord) {
      subjectRecord = await prisma.subject.create({
        data: {
          curriculumId: curriculum.id,
          code: subjectCode,
          name: "Commerce",
          nameTamil: "வணிகவியல்",
          medium,
          engineType: SubjectEngineType.COMMERCE,
          color: "#059669",
          sortOrder: 1,
          isCustom: false,
        },
      });
    }

    for (const u of COMMERCE_UNITS) {
      let unitRecord = await prisma.unit.findFirst({
        where: { subjectId: subjectRecord.id, unitNumber: u.unitNumber, deletedAt: null },
      });
      if (!unitRecord) {
        unitRecord = await prisma.unit.create({
          data: {
            subjectId: subjectRecord.id,
            unitNumber: u.unitNumber,
            title: u.title,
            titleTamil: u.titleTamil,
          },
        });
      }

      const existingChapters = await prisma.chapter.count({
        where: { unitId: unitRecord.id, deletedAt: null },
      });
      if (existingChapters === 0) {
        for (const ch of u.chapters) {
          await prisma.chapter.create({
            data: {
              unitId: unitRecord.id,
              chapterNumber: ch.chapterNumber,
              title: medium === Medium.TAMIL ? ch.titleTamil : ch.title,
              titleTamil: ch.titleTamil,
            },
          });
        }
      }
    }
  }

  console.log("Commerce seed completed (10 Units, 28 Chapters).");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
