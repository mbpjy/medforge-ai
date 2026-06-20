export interface StructuredPPTBullet {
  text: string;
  level: number;
}

export interface StructuredPPTSlide {
  index: number;
  title: string;
  bullets: StructuredPPTBullet[];
  rawText: string;
}

export interface StructuredPPTSection {
  title: string;
  slideIndexes: number[];
}

export interface StructuredPPT {
  title: string;
  slides: StructuredPPTSlide[];
  sections: StructuredPPTSection[];
}

function normalizeLine(line: string) {
  return line.replace(/\u0000/g, "").trim();
}

function looksLikeTitle(line: string, index: number) {
  if (index === 0 && line.length <= 60) return true;
  return line.length <= 48 && /^(第[一二三四五六七八九十\d]+[章节]|[一二三四五六七八九十\d]+[、.．]\s*|#{1,6}\s+)/.test(line);
}

function bulletLevel(line: string) {
  const leadingSpaces = line.match(/^\s*/)?.[0].length ?? 0;
  if (/^\s{4,}/.test(line)) return 2;
  if (/^\s{2,}/.test(line)) return 1;
  if (/^[\-*•·]\s+/.test(line)) return 1;
  if (/^\d+[.)、]\s+/.test(line)) return 1;
  return leadingSpaces >= 2 ? 1 : 0;
}

function cleanBullet(line: string) {
  return normalizeLine(line).replace(/^[\-*•·]\s+/, "").replace(/^\d+[.)、]\s+/, "");
}

function splitSlides(text: string) {
  const bySlideMarker = text
    .split(/(?:^|\n)\s*(?:Slide|幻灯片)\s*\d+\s*[:：]?\s*/i)
    .map((item) => item.trim())
    .filter(Boolean);

  if (bySlideMarker.length > 1) return bySlideMarker;

  return text
    .split(/\n{2,}/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function enhancePPTStructure(text: string): StructuredPPT {
  const slideTexts = splitSlides(text);
  const slides = slideTexts.map((rawText, slideIndex) => {
    const lines = rawText.split(/\r?\n/).map(normalizeLine).filter(Boolean);
    const titleLine = lines.find((line, index) => looksLikeTitle(line, index)) ?? `Slide ${slideIndex + 1}`;
    const bullets = lines
      .filter((line) => line !== titleLine)
      .map((line) => ({
        text: cleanBullet(line),
        level: bulletLevel(line)
      }))
      .filter((bullet) => bullet.text.length > 0)
      .slice(0, 24);

    return {
      index: slideIndex + 1,
      title: titleLine.replace(/^#{1,6}\s+/, ""),
      bullets,
      rawText
    };
  });
  const sections = slides.map((slide) => ({
    title: slide.title,
    slideIndexes: [slide.index]
  }));

  return {
    title: slides[0]?.title ?? "PPT 资料",
    slides,
    sections
  };
}
