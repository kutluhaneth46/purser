"use client";
import { useId } from "react";

// Flags of the International Code of Signals, drawn by hand.
const R = "#d7301f";
const Y = "#f4b400";
const B = "#1d4e9e";
const K = "#1b2126";
const W = "#ffffff";

type Letter = "P" | "U" | "R" | "S" | "E" | "C" | "N" | "L";

function body(l: Letter) {
  switch (l) {
    case "P":
      return (<><rect width="60" height="40" fill={B} /><rect x="20" y="13" width="20" height="14" fill={W} /></>);
    case "U":
      return (<><rect width="60" height="40" fill={W} /><rect width="30" height="20" fill={R} /><rect x="30" y="20" width="30" height="20" fill={R} /></>);
    case "R":
      return (<><rect width="60" height="40" fill={R} /><rect x="25" width="10" height="40" fill={Y} /><rect y="15" width="60" height="10" fill={Y} /></>);
    case "S":
      return (<><rect width="60" height="40" fill={W} /><rect x="20" y="13" width="20" height="14" fill={B} /></>);
    case "E":
      return (<><rect width="60" height="20" fill={B} /><rect y="20" width="60" height="20" fill={R} /></>);
    case "C":
      return (<><rect width="60" height="40" fill={B} /><rect y="8" width="60" height="24" fill={W} /><rect y="14" width="60" height="12" fill={R} /></>);
    case "N":
      return (<>{Array.from({ length: 16 }, (_, i) => <rect key={i} x={(i % 4) * 15} y={Math.floor(i / 4) * 10} width="15" height="10" fill={(i + Math.floor(i / 4)) % 2 ? W : B} />)}</>);
    case "L":
      return (<><rect width="60" height="40" fill={K} /><rect width="30" height="20" fill={Y} /><rect x="30" y="20" width="30" height="20" fill={Y} /></>);
  }
}

export function Flag({ l, w = 36, title }: { l: Letter; w?: number; title?: string }) {
  return (
    <svg className="flag" width={w} height={(w * 2) / 3} viewBox="0 0 60 40" role={title ? "img" : undefined} aria-hidden={title ? undefined : true}>
      {title ? <title>{title}</title> : null}
      {body(l)}
      <rect x="0.5" y="0.5" width="59" height="39" fill="none" stroke="rgba(27,33,38,.35)" />
    </svg>
  );
}

function pennantBody(n: number) {
  switch (n) {
    case 1:
      return (<><rect width="80" height="40" fill={W} /><circle cx="22" cy="20" r="9" fill={R} /></>);
    case 2:
      return (<><rect width="80" height="40" fill={B} /><circle cx="22" cy="20" r="9" fill={W} /></>);
    case 3:
      return (<><rect width="27" height="40" fill={R} /><rect x="27" width="26" height="40" fill={W} /><rect x="53" width="27" height="40" fill={B} /></>);
    case 4:
      return (<><rect width="80" height="40" fill={R} /><rect x="17" width="9" height="40" fill={W} /><rect y="15.5" width="80" height="9" fill={W} /></>);
    case 5:
      return (<><rect width="80" height="40" fill={B} /><rect width="34" height="40" fill={Y} /></>);
    default:
      return (<><rect width="80" height="20" fill={K} /><rect y="20" width="80" height="20" fill={W} /></>);
  }
}

export function Pennant({ n, w = 54 }: { n: number; w?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className="pennant" width={w} height={w / 2} viewBox="0 0 80 40" aria-hidden="true">
      <defs>
        <clipPath id={`p${id}`}>
          <polygon points="0,0 80,15 80,25 0,40" />
        </clipPath>
      </defs>
      <g clipPath={`url(#p${id})`}>{pennantBody(n)}</g>
      <polygon points="0.5,0.5 79.5,15 79.5,25 0.5,39.5" fill="none" stroke="rgba(27,33,38,.35)" />
    </svg>
  );
}

// The word PURSER spelled in signal flags on a halyard.
export function Hoist() {
  const word: Letter[] = ["P", "U", "R", "S", "E", "R"];
  return (
    <svg className="hoist" viewBox="0 0 220 470" aria-hidden="true">
      <line x1="40" y1="0" x2="40" y2="470" stroke="#1b2126" strokeWidth="2" />
      {word.map((l, i) => (
        <g key={i} transform={`translate(${46 + (i % 2) * 18} ${18 + i * 74}) rotate(${i % 2 ? 2.5 : -2})`}>
          <line x1="-6" y1="2" x2="0" y2="2" stroke="#1b2126" strokeWidth="1.5" />
          <line x1="-6" y1="58" x2="0" y2="58" stroke="#1b2126" strokeWidth="1.5" />
          <g transform="scale(1.5)">
            {body(l)}
            <rect x="0.5" y="0.5" width="59" height="39" fill="none" stroke="rgba(27,33,38,.35)" />
          </g>
          <text x="102" y="38" fontFamily="var(--f-slab)" fontWeight="700" fontSize="26" fill="#1b2126">{l}</text>
        </g>
      ))}
    </svg>
  );
}
