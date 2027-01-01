// The piece drawings, made for this project. Each is drawn in a 45 by 45 box. The fill
// and outline colours come from the element that uses them, and --detail colours the
// inner lines.
import type { Piece } from "../rules/index.ts";

const detail = (d: string) =>
  `<path d="${d}" fill="none" style="stroke:var(--detail)" stroke-linecap="round"/>`;

const base = '<path d="M10 39.5v-2.5q0-2 2-2h21q2 0 2 2v2.5z"/>';

export const PIECE_SHAPES: Record<Piece["type"], string> = {
  p: `<path d="M13 35q0-9 6.5-13.5h6q6.500 4.500 6.500 13.500z"/>
    <path d="M16 22.500h13v-2.500h-13z"/>
    <circle cx="22.500" cy="14.500" r="6"/>${base}`,
  r: `<path d="M13.500 35l2-18h14l2 18z"/>
    <path d="M12 17v-9h4.500v3.500h3.500V8h5v3.500h3.500V8H33v9z"/>
    ${detail("M15.500 20.500h14M14 31.500h17")}${base}`,
  n: `<path d="M14 35q0-6 5-10.500 2.500-2.500 2.500-5-3 3-7 3.500-2 2.500-4 2t-2.500-3.500l7-10q2-3 4.500-4l1-4.500 4 4q10 2 10 15.500V35z"/>
    <circle cx="17.500" cy="14.500" r="1.300" style="fill:var(--detail);stroke:none"/>
    ${detail("M25 11q5 4 5 12t-3 12")}${base}`,
  b: `<path d="M16 35q2-5 2-7-4.500-3-4.500-8 0-6 9-12.500 9 6.500 9 12.500 0 5-4.500 8 0 2 2 7z"/>
    <circle cx="22.500" cy="6.500" r="2.800"/>
    ${detail("M22.500 15v9M18.500 19h8M18 29.500h9")}${base}`,
  q: `<path d="M13 35l-4-23 7.500 11 1.500-15 4.500 14L27 8l1.500 15L36 12l-4 23z"/>
    <circle cx="9" cy="10.500" r="2.500"/><circle cx="18" cy="7" r="2.500"/>
    <circle cx="27" cy="7" r="2.500"/><circle cx="36" cy="10.500" r="2.500"/>
    ${detail("M14 31q8.500-2.500 17 0")}${base}`,
  k: `<path d="M21 4h3v3.500h3.500v3H24V16h-3v-5.500h-3.500v-3H21z"/>
    <path d="M13 35q-6-8-5-13 1-6 7-6 5 0 7.500 6 2.500-6 7.500-6 6 0 7 6 1 5-5 13z"/>
    ${detail("M22.500 22v9M14 31q8.500-2.500 17 0")}${base}`,
};
