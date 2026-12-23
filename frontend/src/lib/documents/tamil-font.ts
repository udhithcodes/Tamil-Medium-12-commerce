const BAMINI_PATTERNS = [
  /jkpo;/,
  /nghUs;/,
  /tzf;fk;/,
  /fzpjk;/,
  /tzpfk;/,
  /myF/,
  /ghlk;/,
  /Nkyhz;ik/,
  /rhpahd\s+tpilia/,
  /Njh;e;njL/,
  /ngUtpdhf;fs;/,
  /[a-zA-Z]{2,};[a-zA-Z]{2,}/,
];

const UNICODE_TAMIL_REGEX = /[\u0B80-\u0BFF]/g;

export function detectLanguage(text: string): "TAMIL" | "ENGLISH" | "BILINGUAL" {
  const tamilMatches = text.match(UNICODE_TAMIL_REGEX)?.length ?? 0;
  const latinMatches = text.match(/[A-Za-z]/g)?.length ?? 0;

  if (tamilMatches > 15 && latinMatches > 20) return "BILINGUAL";
  if (tamilMatches > 15) return "TAMIL";
  return "ENGLISH";
}

export function detectLegacyTamilFont(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 20) return false;

  const unicodeTamilCount = trimmed.match(UNICODE_TAMIL_REGEX)?.length ?? 0;
  if (unicodeTamilCount > 20) return false;

  let hits = 0;
  for (const pattern of BAMINI_PATTERNS) {
    if (pattern.test(trimmed)) hits++;
  }

  const highAsciiRatio =
    (trimmed.match(/[\u00C0-\u024F]/g)?.length ?? 0) / Math.max(1, trimmed.length);

  return hits >= 1 || highAsciiRatio > 0.08;
}

const RAW_BAMINI_PAIRS: Array<[string, string]> = [
  // Sri & Grantha pulli
  ["=p", "ஸ்ரீ"],
  ["\\;", "ஷ்"],
  ["[;", "ஜ்"],
  ["];", "ஸ்"],
  ["`;", "ஹ்"],

  // Bamini N+C+h; (ேர், not ோ்)
  ["Nfh;", "கேர்"], ["Nqh;", "ஙேர்"], ["Nrh;", "சேர்"], ["NQh;", "ஞேர்"], ["Nlh;", "டேர்"],
  ["Nzh;", "ணேர்"], ["Njh;", "தேர்"], ["Neh;", "நேர்"], ["Ngh;", "பேர்"], ["Nkh;", "மேர்"],
  ["Nah;", "யேர்"], ["Nuh;", "ரேர்"], ["Nyh;", "லேர்"], ["Nth;", "வேர்"], ["Noh;", "ழேர்"],
  ["Nsh;", "ளேர்"], ["Nwh;", "றேர்"], ["Ndh;", "னேர்"],

  // Compound vowels: n + C + s => C + ௌ
  ["nfs", "கௌ"], ["nqs", "ஙௌ"], ["nrs", "சௌ"], ["nQs", "ஞௌ"], ["nls", "டௌ"],
  ["nzs", "ணௌ"], ["njs", "தௌ"], ["nes", "நௌ"], ["ngs", "பௌ"], ["nks", "மௌ"],
  ["nas", "யௌ"], ["nus", "ரௌ"], ["nys", "லௌ"], ["nts", "வௌ"], ["nos", "ழௌ"],
  ["nss", "ளௌ"], ["nws", "றௌ"], ["nds", "னௌ"],

  // Pre-base vowel N + C + h => C + ோ
  ["Nfh", "கோ"], ["Nqh", "ஙோ"], ["Nrh", "சோ"], ["NQh", "ஞோ"], ["Nlh", "டோ"],
  ["Nzh", "ணோ"], ["Njh", "தோ"], ["Neh", "நோ"], ["Ngh", "போ"], ["Nkh", "மோ"],
  ["Nah", "யோ"], ["Nuh", "ரோ"], ["Nyh", "லோ"], ["Nth", "வோ"], ["Noh", "ழோ"],
  ["Nsh", "ளோ"], ["Nwh", "றோ"], ["Ndh", "னோ"], ["N[h", "ஜோ"], ["N\\h", "ஷோ"],
  ["N]h", "ஸோ"], ["N`h", "ஹோ"],

  // Pre-base vowel n + C + h => C + ொ
  ["nfh", "கொ"], ["nqh", "ஙொ"], ["nrh", "சொ"], ["nQh", "ஞொ"], ["nlh", "டொ"],
  ["nzh", "ணொ"], ["njh", "தொ"], ["neh", "நொ"], ["ngh", "பொ"], ["nkh", "மொ"],
  ["nah", "யொ"], ["nuh", "ரொ"], ["nyh", "லொ"], ["nth", "வொ"], ["noh", "ழொ"],
  ["nsh", "ளொ"], ["nwh", "றொ"], ["ndh", "னொ"], ["n[h", "ஜொ"], ["n\\h", "ஷொ"],
  ["n]h", "ஸொ"], ["n`h", "ஹொ"],

  // Pre-base vowel i + C => C + ை
  ["if", "கை"], ["iq", "ஙை"], ["ir", "சை"], ["iQ", "ஞை"], ["il", "டை"],
  ["iz", "ணை"], ["ij", "தை"], ["ie", "நை"], ["ig", "பை"], ["ik", "மை"],
  ["ia", "யை"], ["iu", "ரை"], ["iy", "லை"], ["it", "வை"], ["io", "ழை"],
  ["is", "ளை"], ["iw", "றை"], ["id", "னை"], ["i[", "ஜை"], ["i\\", "ஷை"],
  ["i]", "ஸை"], ["i`", "ஹை"],

  // Pre-base vowel N + C => C + ே
  ["Nf", "கே"], ["Nq", "ஙே"], ["Nr", "சே"], ["NQ", "ஞே"], ["Nl", "டே"],
  ["Nz", "ணே"], ["Nj", "தே"], ["Ne", "நே"], ["Ng", "பே"], ["Nk", "மே"],
  ["Na", "யே"], ["Nu", "ரே"], ["Ny", "லே"], ["Nt", "வே"], ["No", "ழே"],
  ["Ns", "ளே"], ["Nw", "றே"], ["Nd", "னே"], ["N[", "ஜே"], ["N\\", "ஷே"],
  ["N]", "ஸே"], ["N`", "ஹே"],

  // Pre-base vowel n + C => C + ெ
  ["nf", "கெ"], ["nq", "ஙெ"], ["nr", "செ"], ["nQ", "ஞெ"], ["nl", "டெ"],
  ["nz", "ணெ"], ["nj", "தெ"], ["ne", "நெ"], ["ng", "பெ"], ["nk", "மெ"],
  ["na", "யெ"], ["nu", "ரெ"], ["ny", "லெ"], ["nt", "வெ"], ["no", "ழெ"],
  ["ns", "ளெ"], ["nw", "றெ"], ["nd", "னெ"], ["n[", "ஜெ"], ["n\\", "ஷெ"],
  ["n]", "ஸெ"], ["n`", "ஹெ"],

  // Uyir-mei uu / u special Bamini ligatures
  ["G+", "பூ"], ["K+", "மூ"], ["L+", "டூ"], ["R+", "சூ"], ["Z+", "ணூ"],
  ["E+", "நூ"], ["Y+", "லூ"], ["A+", "யூ"], ["T+", "வூ"], ["O+", "ழூ"],
  ["S+", "ளூ"], ["W+", "றூ"], ["D+", "னூ"], ["%+", "மூ"], ["%", "மூ"],
  ["#", "சூ"], ["&", "ரூ"], ["$", "கூ"], ["F", "கு"], ["J", "து"],

  // Pulli (consonant + ;)
  ["f;", "க்"], ["q;", "ங்"], ["r;", "ச்"], ["Q;", "ஞ்"], ["l;", "ட்"],
  ["z;", "ண்"], ["j;", "த்"], ["e;", "ந்"], ["g;", "ப்"], ["k;", "ம்"],
  ["a;", "ய்"], ["u;", "ர்"], ["y;", "ல்"], ["t;", "வ்"], ["o;", "ழ்"],
  ["s;", "ள்"], ["w;", "ற்"], ["d;", "ன்"], ["h;", "ர்"],

  // Consonant + i / ii (Bamini uses hp -> ரி, hP -> ரீ)
  ["hp", "ரி"], ["hP", "ரீ"],
  ["fp", "கி"], ["fP", "கீ"], ["qp", "ஙி"], ["qP", "ஙீ"],
  ["rp", "சி"], ["rP", "சீ"], ["Qp", "ஞி"], ["QP", "ஞீ"],
  ["lp", "டி"], ["lP", "டீ"], ["zp", "ணி"], ["zP", "ணீ"],
  ["jp", "தி"], ["jP", "தீ"], ["ep", "நி"], ["eP", "நீ"],
  ["gp", "பி"], ["gP", "பீ"], ["kp", "மி"], ["kP", "மீ"],
  ["ap", "யி"], ["aP", "யீ"], ["up", "ரி"], ["uP", "ரீ"],
  ["yp", "லி"], ["yP", "லீ"], ["tp", "வி"], ["tP", "வீ"],
  ["op", "ழி"], ["oP", "ழீ"], ["sp", "ளி"], ["sP", "ளீ"],
  ["wp", "றி"], ["wP", "றீ"], ["dp", "னி"], ["dP", "னீ"],

  // Single-keyform uyir-mei 'u' / 'ti' / 'tii'
  ["b", "டி"], ["B", "டீ"], ["^", "டூ"],
  ["R", "சு"], ["L", "டு"], ["Z", "ணு"], ["E", "நு"],
  ["G", "பு"], ["K", "மு"], ["A", "யு"], ["U", "ரு"],
  ["Y", "லு"], ["T", "வு"], ["O", "ழு"], ["S", "ளு"],
  ["W", "று"], ["D", "னு"], ["+", "ூ"], ["P", "ீ"], ["p", "ி"],

  // Vowels & Aaytham
  ["xs", "ஔ"], ["m", "அ"], ["M", "ஆ"], [",", "இ"], ["<", "ஈ"],
  ["c", "உ"], ["C", "ஊ"], ["v", "எ"], ["V", "ஏ"], ["I", "ஐ"],
  ["x", "ஒ"], ["X", "ஓ"], ["/", "ஃ"],

  // Standalone consonants
  ["f", "க"], ["q", "ங"], ["r", "ச"], ["Q", "ஞ"], ["l", "ட"],
  ["z", "ண"], ["j", "த"], ["e", "ந"], ["g", "ப"], ["k", "ம"],
  ["a", "ய"], ["u", "ர"], ["y", "ல"], ["t", "வ"], ["o", "ழ"],
  ["s", "ள"], ["w", "ற"], ["d", "ன"], ["[", "ஜ"], ["\\", "ஷ"],
  ["]", "ஸ"], ["`", "ஹ"],

  // Post-base aa sign, pulli, comma
  ["h", "ா"], [";", "்"], [">", ","],
];

const ORDERED_BAMINI_PAIRS: Array<[string, string]> = [...RAW_BAMINI_PAIRS].sort(
  (a, b) => b[0].length - a[0].length
);

export function convertBaminiTokenToUnicode(
  rawToken: string,
  lineIsBamini = false
): string {
  // Keep pure English words/abbreviations/numbers/emails untouched
  if (
    /^https?:\/\//i.test(rawToken) ||
    /@/.test(rawToken) ||
    /^(?:PREPARED|BY|MR\.?|PG|TEACHER|COMMERCE|ACCOUNTANCY|BOILER|PLANT|BOYS|HR|SEC|SCHOOL|KAILASAPURAM|TRICHY|PAGE|VUCA|SEBI|MBO|MBE|LPG|HRM|NGO|UPI|GST|PDF|WWW\.KALVIKADAL\.IN|[IVX]+\.?|\d+[.)]?|[_.\-:*()]+)$/i.test(
      rawToken
    )
  ) {
    return rawToken;
  }

  // Preserve Roman numeral prefixes glued to a word (e.g. I.rhpahd -> I.சரியான)
  const gluedRoman = rawToken.match(/^([IVX]+\.)(.+)$/);
  if (gluedRoman) {
    return `${gluedRoman[1]}${convertBaminiTokenToUnicode(gluedRoman[2]!, lineIsBamini)}`;
  }

  // Handle Bamini MCQ option labels: m). M). ,). <). (even when glued to the next word)
  const gluedOpt = rawToken.match(/^([mM,<])(\)\.?)(.*)$/);
  if (gluedOpt) {
    const map: Record<string, string> = { m: "அ", M: "ஆ", ",": "இ", "<": "ஈ" };
    const prefix = `${map[gluedOpt[1]!] ?? gluedOpt[1]}${gluedOpt[2]}`;
    if (!gluedOpt[3]) return prefix;
    return `${prefix}${convertBaminiTokenToUnicode(gluedOpt[3], lineIsBamini)}`;
  }

  // Keep Bamini bullet characters cleanly as Unicode bullets
  const cleaned = rawToken.replace(
    /[\uF0B7\uF0A7\uF0AE\uF0DC\uF051\uF053\uF07C\u221E]/g,
    "•"
  );

  // Preserve capitalized English words only when the surrounding line is not clearly Bamini Tamil
  const hasBaminiMarker =
    /[;<>]|[\^\\]|n[frjlzgeakuytohswdq]|N[frjlzgeakuytohswdq]|i[frjlzgeakuytohswdq]/.test(
      cleaned
    );
  if (!lineIsBamini && /^[A-Z][a-z]+$/.test(cleaned) && !hasBaminiMarker) {
    return cleaned;
  }

  let out = "";
  let i = 0;
  while (i < cleaned.length) {
    let matched = false;
    for (const [src, dst] of ORDERED_BAMINI_PAIRS) {
      if (cleaned.startsWith(src, i)) {
        out += dst;
        i += src.length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      out += cleaned[i]!;
      i += 1;
    }
  }

  return out;
}

export function convertBaminiToUnicode(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (
        !trimmed ||
        /^Prepared By:/i.test(trimmed) ||
        /^PREPARED BY/i.test(trimmed) ||
        /kalvikadal/i.test(trimmed) ||
        /BOILER PLANT|KAILASAPURAM|TRICHY|PG TEACHER|Cell:/i.test(trimmed)
      ) {
        return line;
      }
      if (!/[a-zA-Z;,<>]/.test(trimmed)) return line;
      const lineIsBamini =
        /[;<>]|N[frjlzgeakuytohswdq]|n[frjlzgeakuytohswdq]|i[frjlzgeakuytohswdq]/.test(
          trimmed
        );
      return line
        .split(/(\s+)/)
        .map((part) =>
          /^\s+$/.test(part)
            ? part
            : convertBaminiTokenToUnicode(part, lineIsBamini)
        )
        .join("");
    })
    .join("\n");
}
