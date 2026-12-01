export type DocumentType = 'document' | 'spreadsheet' | 'presentation' | 'csv';

export interface PageSetup {
  size: 'a4' | 'letter' | 'legal' | 'custom';
  customWidthMm?: number;
  customHeightMm?: number;
  border?: 'none' | 'single' | 'double';
  orientation: 'portrait' | 'landscape';
  margin: 'narrow' | 'normal' | 'wide';
  columns: 1 | 2 | 3;
  lineHeight?: number;
}

export interface TextDocument {
  id: string;
  name: string;
  type: 'document';
  content: string;
  page?: PageSetup;
  fontFamily?: string;
  createdAt: number;
  updatedAt: number;
}

export type NumberFormat = 'general' | 'number' | 'currency' | 'percent' | 'date' | 'text';

export interface CellStyle {
  b?: boolean;
  i?: boolean;
  u?: boolean;
  s?: boolean;
  align?: 'left' | 'center' | 'right';
  color?: string;
  bg?: string;
  fmt?: NumberFormat;
  decimals?: number;
  wrap?: boolean;
}

export interface SpreadsheetCell {
  value: string;
  formula?: string;
  style?: CellStyle;
}

export interface SpreadsheetSheet {
  id: string;
  name: string;
  rows: number;
  cols: number;
  data: Record<string, SpreadsheetCell>;
  colWidths?: Record<number, number>;
  freezeRow?: boolean;
  freezeCol?: boolean;
}

export interface SpreadsheetDocument {
  id: string;
  name: string;
  type: 'spreadsheet';
  sheets: SpreadsheetSheet[];
  activeSheetId: string;
  createdAt: number;
  updatedAt: number;
}

export interface SlideElement {
  id: string;
  type: 'text' | 'image' | 'shape';
  x: number;
  y: number;
  width: number;
  height: number;
  content?: string;
  fontSize?: number;
  fontWeight?: string;
  color?: string;
  backgroundColor?: string;
  imageData?: string;
  shapeType?: 'rectangle' | 'circle' | 'triangle';
}

export interface Slide {
  id: string;
  layout: 'title' | 'content' | 'blank' | 'two-column';
  backgroundColor: string;
  elements: SlideElement[];
}

/** Legacy shape kept so documents saved by earlier versions still open. */
export interface PresentationDocument {
  id: string;
  name: string;
  type: 'presentation';
  slides: Slide[];
  template: string;
  createdAt: number;
  updatedAt: number;
}

/** Legacy shape kept so documents saved by earlier versions still open. */
export interface CSVDocument {
  id: string;
  name: string;
  type: 'csv';
  headers: string[];
  rows: string[][];
  delimiter: string;
  createdAt: number;
  updatedAt: number;
}

export type AnyDocument = TextDocument | SpreadsheetDocument | PresentationDocument | CSVDocument;
export type WorkDocument = TextDocument | SpreadsheetDocument;
