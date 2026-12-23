import { PrismaClient, Medium, SubjectEngineType } from "@prisma/client";

const prisma = new PrismaClient();

interface SeedSubject {
  code: string;
  name: string;
  nameTamil: string;
  engineType: SubjectEngineType;
  color: string;
  units: Array<{
    unitNumber: number;
    title: string;
    titleTamil: string;
    chapters: Array<{ chapterNumber: number; title: string; titleTamil: string }>;
  }>;
}

const TN_CLASS_12_SUBJECTS: SeedSubject[] = [
  {
    code: "TAMIL_12",
    name: "Tamil",
    nameTamil: "தமிழ்",
    engineType: SubjectEngineType.TAMIL,
    color: "#e11d48",
    units: [
      {
        unitNumber: 1,
        title: "Unit 1: Mozhi (Language & Classical Literature)",
        titleTamil: "இயல் 1: மொழி",
        chapters: [
          { chapterNumber: 1, title: "Tamizh Mozhiyin Nadai Azhagiyaal", titleTamil: "தமிழ்மொழியின் நடை அழகியல்" },
          { chapterNumber: 2, title: "Thannai Aridhal", titleTamil: "தன்னை அறிதல்" },
        ],
      },
      {
        unitNumber: 2,
        title: "Unit 2: Iyarkai & Velanmai (Nature & Ecology)",
        titleTamil: "இயல் 2: இயற்கை, வேளாண்மை",
        chapters: [
          { chapterNumber: 3, title: "Perumazhaikkaalam", titleTamil: "பெருமழைக்காலம்" },
          { chapterNumber: 4, title: "Purananooru & Thirukkural", titleTamil: "புறநானூறு & திருக்குறள்" },
        ],
      },
    ],
  },
  {
    code: "ENGLISH_12",
    name: "English",
    nameTamil: "ஆங்கிலம்",
    engineType: SubjectEngineType.ENGLISH,
    color: "#2563eb",
    units: [
      {
        unitNumber: 1,
        title: "Unit 1: Two Gentlemen of Verona & Grammar",
        titleTamil: "அலகு 1: உரைநடை மற்றும் இலக்கணம்",
        chapters: [
          { chapterNumber: 1, title: "Two Gentlemen of Verona", titleTamil: "வெரோனாவின் இரு இளைஞர்கள்" },
          { chapterNumber: 2, title: "The Castle (Poem) & Tenses", titleTamil: "கோட்டை (கவிதை) & காலங்கள்" },
        ],
      },
      {
        unitNumber: 2,
        title: "Unit 2: A Nice Cup of Tea & Writing Skills",
        titleTamil: "அலகு 2: கட்டுரை மற்றும் எழுத்துத் திறன்",
        chapters: [
          { chapterNumber: 3, title: "A Nice Cup of Tea", titleTamil: "ஒரு கோப்பை தேநீர்" },
          { chapterNumber: 4, title: "Our Casuarina Tree", titleTamil: "சவுக்கு மரம்" },
        ],
      },
    ],
  },
  {
    code: "COMMERCE_12",
    name: "Commerce",
    nameTamil: "வணிகவியல்",
    engineType: SubjectEngineType.COMMERCE,
    color: "#059669",
    units: [
      {
        unitNumber: 1,
        title: "Unit 1: Management Process",
        titleTamil: "அலகு 1: மேலாண்மைச் செயல்முறை",
        chapters: [
          { chapterNumber: 1, title: "Principles of Management", titleTamil: "மேலாண்மைத் தத்துவங்கள்" },
          { chapterNumber: 2, title: "Functions of Management", titleTamil: "மேலாண்மையின் பணிகள்" },
          { chapterNumber: 3, title: "Management by Objectives (MBO) and MBE", titleTamil: "குறியிலக்கு மேலாண்மை (MBO)" },
        ],
      },
      {
        unitNumber: 2,
        title: "Unit 2: Financial Markets",
        titleTamil: "அலகு 2: நிதிச் சந்தைகள்",
        chapters: [
          { chapterNumber: 4, title: "Introduction to Financial Markets", titleTamil: "நிதிச் சந்தை ஓர் அறிமுகம்" },
          { chapterNumber: 5, title: "Capital Market", titleTamil: "மூலதனச் சந்தை" },
          { chapterNumber: 6, title: "Money Market", titleTamil: "பணச் சந்தை" },
        ],
      },
      {
        unitNumber: 3,
        title: "Unit 3: Financial Markets II & Stock Exchange",
        titleTamil: "அலகு 3: பங்குச் சந்தை மற்றும் SEBI",
        chapters: [
          { chapterNumber: 7, title: "Stock Exchange", titleTamil: "பங்குச் சந்தை" },
          { chapterNumber: 8, title: "Securities and Exchange Board of India (SEBI)", titleTamil: "இந்தியப் பங்கு மற்றும் பரிவர்த்தனை வாரியம் (SEBI)" },
        ],
      },
    ],
  },
  {
    code: "ACCOUNTANCY_12",
    name: "Accountancy",
    nameTamil: "கணக்குப்பதிவியல்",
    engineType: SubjectEngineType.ACCOUNTANCY,
    color: "#7c3aed",
    units: [
      {
        unitNumber: 1,
        title: "Unit 1: Accounts from Incomplete Records",
        titleTamil: "அலகு 1: முழுமை பெறா பதிவேடுகளிலிருந்து கணக்குகள்",
        chapters: [
          { chapterNumber: 1, title: "Statement of Affairs Method", titleTamil: "நிலை அறிக்கை முறை" },
          { chapterNumber: 2, title: "Conversion Method", titleTamil: "மாற்றும் முறை" },
        ],
      },
      {
        unitNumber: 2,
        title: "Unit 2: Accounts of Not-for-Profit Organisation",
        titleTamil: "அலகு 2: இலாப நோக்கற்ற அமைப்புகளின் கணக்குகள்",
        chapters: [
          { chapterNumber: 3, title: "Receipts and Payments Account", titleTamil: "பெறுதல்கள் மற்றும் செலுத்துதல்கள் கணக்கு" },
          { chapterNumber: 4, title: "Income and Expenditure Account & Balance Sheet", titleTamil: "வருவாய் மற்றும் செலவினக் கணக்கு" },
        ],
      },
      {
        unitNumber: 3,
        title: "Unit 3: Partnership Accounts",
        titleTamil: "அலகு 3: கூட்டாண்மைக் கணக்குகள்",
        chapters: [
          { chapterNumber: 5, title: "Fundamentals of Partnership", titleTamil: "கூட்டாண்மை அடிப்படைகள்" },
          { chapterNumber: 6, title: "Goodwill in Partnership Accounts", titleTamil: "நற்பெயர் மதிப்பீடு" },
        ],
      },
    ],
  },
  {
    code: "HISTORY_12",
    name: "History",
    nameTamil: "வரலாறு",
    engineType: SubjectEngineType.HISTORY,
    color: "#d97706",
    units: [
      {
        unitNumber: 1,
        title: "Unit 1: Rise of Nationalism in India",
        titleTamil: "அலகு 1: இந்தியாவில் தேசியத்தின் எழுச்சி",
        chapters: [
          { chapterNumber: 1, title: "Rise of Nationalism in India", titleTamil: "இந்தியாவில் தேசியத்தின் எழுச்சி" },
          { chapterNumber: 2, title: "Rise of Extremism and Swadeshi Movement", titleTamil: "தீவிர தேசியவாதத்தின் எழுச்சியும் சுதேசி இயக்கமும்" },
        ],
      },
      {
        unitNumber: 2,
        title: "Unit 2: Impact of World War I & Gandhian Era",
        titleTamil: "அலகு 2: காந்திய காலகட்டம்",
        chapters: [
          { chapterNumber: 3, title: "Advent of Gandhi and Mass Mobilisation", titleTamil: "காந்தியடிகளின் வருகையும் மக்கள் இயக்கமும்" },
          { chapterNumber: 4, title: "Last Phase of Indian National Movement", titleTamil: "இந்திய தேசிய இயக்கத்தின் இறுதிக்கட்டம்" },
        ],
      },
    ],
  },
  {
    code: "MATHEMATICS_12",
    name: "Mathematics",
    nameTamil: "கணிதம்",
    engineType: SubjectEngineType.MATHEMATICS,
    color: "#0891b2",
    units: [
      {
        unitNumber: 1,
        title: "Unit 1: Applications of Matrices and Determinants",
        titleTamil: "அலகு 1: அணிகள் மற்றும் அணிக்கோவைகளின் பயன்பாடுகள்",
        chapters: [
          { chapterNumber: 1, title: "Inverse of a Non-Singular Square Matrix", titleTamil: "பூச்சியமற்ற கோவை சதுர அணியின் நேர்மாறு" },
          { chapterNumber: 2, title: "System of Linear Equations", titleTamil: "நேரியச் சமன்பாடுகளின் தொகுப்பு" },
        ],
      },
      {
        unitNumber: 2,
        title: "Unit 2: Complex Numbers & Theory of Equations",
        titleTamil: "அலகு 2: கலப்பெண்கள் மற்றும் சமன்பாட்டியல்",
        chapters: [
          { chapterNumber: 3, title: "Complex Numbers", titleTamil: "கலப்பெண்கள்" },
          { chapterNumber: 4, title: "Theory of Equations", titleTamil: "சமன்பாட்டியல்" },
        ],
      },
    ],
  },
];

async function main() {
  console.log("Seeding AI Study Companion database...");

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

  await prisma.board.upsert({
    where: { code: "CBSE" },
    update: { name: "CBSE (Central Board of Secondary Education)" },
    create: {
      code: "CBSE",
      name: "CBSE (Central Board of Secondary Education)",
      nameTamil: "மத்திய இடைநிலைக் கல்வி வாரியம் (CBSE)",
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

  await prisma.standard.upsert({
    where: { boardId_code: { boardId: tnBoard.id, code: "CLASS_11" } },
    update: { name: "Class 11 (Higher Secondary)", nameTamil: "வகுப்பு 11 (மேல்நிலை முதலாம் ஆண்டு)" },
    create: {
      boardId: tnBoard.id,
      code: "CLASS_11",
      name: "Class 11 (Higher Secondary)",
      nameTamil: "வகுப்பு 11 (மேல்நிலை முதலாம் ஆண்டு)",
      sortOrder: 11,
    },
  });

  for (const medium of [Medium.ENGLISH, Medium.TAMIL]) {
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

    for (let sIdx = 0; sIdx < TN_CLASS_12_SUBJECTS.length; sIdx++) {
      const subj = TN_CLASS_12_SUBJECTS[sIdx]!;
      const subjectCode = `${subj.code}_${medium}`;

      let subjectRecord = await prisma.subject.findFirst({
        where: { curriculumId: curriculum.id, code: subjectCode },
      });

      if (!subjectRecord) {
        subjectRecord = await prisma.subject.create({
          data: {
            curriculumId: curriculum.id,
            code: subjectCode,
            name: subj.name,
            nameTamil: subj.nameTamil,
            medium,
            engineType: subj.engineType,
            color: subj.color,
            sortOrder: sIdx + 1,
            isCustom: false,
          },
        });

        for (const u of subj.units) {
          const unitRecord = await prisma.unit.create({
            data: {
              subjectId: subjectRecord.id,
              unitNumber: u.unitNumber,
              title: u.title,
              titleTamil: u.titleTamil,
            },
          });

          for (const ch of u.chapters) {
            await prisma.chapter.create({
              data: {
                unitId: unitRecord.id,
                chapterNumber: ch.chapterNumber,
                title: ch.title,
                titleTamil: ch.titleTamil,
              },
            });
          }
        }
      }
    }
  }

  console.log("Seed completed successfully.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
