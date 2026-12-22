export interface GuideTable {
  caption?: string;
  headers: string[];
  rows: string[][];
}

export interface GuideCallout {
  kind: 'note' | 'tip' | 'warning';
  title: string;
  body: string;
}

export interface GuideCodeBlock {
  label: string;
  language: string;
  code: string;
}

export interface GuideSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  table?: GuideTable;
  callout?: GuideCallout;
  codeBlock?: GuideCodeBlock;
}

export interface GuideEntry {
  slug: string;
  title: string;
  subtitle: string;
  category: 'Fundamentals' | 'Hardware & Math' | 'Runtimes' | 'Workflows';
  readingTimeMin: number;
  updatedDate: string;
  summary: string;
  keyTakeaways: string[];
  sections: GuideSection[];
  relatedModelSlugs: string[];
  relatedGuideSlugs: string[];
}
