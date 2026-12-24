import type { PropDecorationKey } from "@/lib/catalog";

// 商品を置いていない空き区画に置く、小さな置き物（ランプ、植物、写真立て、かご、リボン）。
// 40 × 40 の中に描き、底が下の線にそろう。size で大きさを変える。

function Lamp({ accent }: { accent: string }) {
  return (
    <g>
      <circle cx="20" cy="16" r="15" fill="#FFE7A1" fillOpacity="0.35" />
      <ellipse cx="20" cy="38.5" rx="8" ry="1.6" fill="#7A5A3A" />
      <rect x="18.8" y="22" width="2.4" height="16" rx="1" fill="#8C6B49" />
      <path
        d="M10 22 L14 7 H26 L30 22 Z"
        fill={accent}
        fillOpacity="0.85"
        stroke="#6B4A2E"
        strokeWidth="0.8"
      />
      <path d="M13 21 L16 9" stroke="#FFF7DC" strokeWidth="1" strokeOpacity="0.5" />
    </g>
  );
}

function Plant() {
  return (
    <g>
      <path d="M13 28 H27 L25 39 H15 Z" fill="#C9835A" stroke="#7A4A2B" strokeWidth="0.8" />
      <rect
        x="12"
        y="26.5"
        width="16"
        height="3"
        rx="1"
        fill="#D79A70"
        stroke="#7A4A2B"
        strokeWidth="0.6"
      />
      <path
        d="M20 27 C12 24 8 16 10 8 C17 10 21 17 20 27Z"
        fill="#4E9A5B"
        stroke="#2D6A3A"
        strokeWidth="0.7"
      />
      <path
        d="M20 27 C28 24 32 16 30 8 C23 10 19 17 20 27Z"
        fill="#5FB06C"
        stroke="#2D6A3A"
        strokeWidth="0.7"
      />
      <path
        d="M20 27 C17 20 18 12 20 4 C23 12 23 20 20 27Z"
        fill="#3F8A4D"
        stroke="#2D6A3A"
        strokeWidth="0.7"
      />
    </g>
  );
}

function Frame({ accent }: { accent: string }) {
  return (
    <g>
      <path d="M20 30 L26 39" stroke="#6B4A2E" strokeWidth="1.4" />
      <rect
        x="7"
        y="9"
        width="26"
        height="26"
        rx="1.5"
        fill="#8C6B49"
        stroke="#5C4128"
        strokeWidth="0.8"
      />
      <rect x="10.5" y="12.5" width="19" height="19" fill="#FFF7DC" />
      <circle cx="20" cy="19" r="3.4" fill={accent} fillOpacity="0.8" />
      <path d="M11 31 C15 24 19 27 22 24 C25 21 28 26 29.5 31Z" fill={accent} fillOpacity="0.55" />
    </g>
  );
}

function Basket({ accent }: { accent: string }) {
  return (
    <g>
      <path d="M9 18 C9 4 31 4 31 18" fill="none" stroke="#8A6A3F" strokeWidth="1.8" />
      <path d="M6 18 H34 L31 38 H9 Z" fill="#D2A66B" stroke="#7A5A30" strokeWidth="0.9" />
      <path d="M8 24 H32 M9 30 H31" stroke="#9C7A48" strokeWidth="0.9" />
      <path d="M14 18 L13 38 M20 18 V38 M26 18 L27 38" stroke="#9C7A48" strokeWidth="0.7" />
      <path
        d="M8 18 Q20 13 32 18"
        fill="none"
        stroke={accent}
        strokeWidth="2.4"
        strokeOpacity="0.85"
      />
    </g>
  );
}

function Ribbon({ accent }: { accent: string }) {
  return (
    <g>
      <path
        d="M20 26 L12 38 L17 36 L20 39Z"
        fill={accent}
        fillOpacity="0.8"
        stroke="#6B3A44"
        strokeWidth="0.5"
      />
      <path
        d="M20 26 L28 38 L23 36 L20 39Z"
        fill={accent}
        fillOpacity="0.8"
        stroke="#6B3A44"
        strokeWidth="0.5"
      />
      <path
        d="M20 26 C10 14 4 22 9 28 C13 31 18 28 20 26Z"
        fill={accent}
        stroke="#6B3A44"
        strokeWidth="0.6"
      />
      <path
        d="M20 26 C30 14 36 22 31 28 C27 31 22 28 20 26Z"
        fill={accent}
        stroke="#6B3A44"
        strokeWidth="0.6"
      />
      <circle cx="20" cy="26" r="3" fill={accent} stroke="#6B3A44" strokeWidth="0.6" />
    </g>
  );
}

export function DecorProp({
  kind,
  cx,
  baseY,
  size,
  accent,
}: {
  kind: PropDecorationKey;
  cx: number;
  baseY: number;
  size: number;
  accent: string;
}) {
  const scale = size / 40;
  return (
    <g
      data-decoration={kind}
      transform={`translate(${Math.round((cx - size / 2) * 100) / 100} ${Math.round((baseY - size) * 100) / 100}) scale(${Math.round(scale * 1000) / 1000})`}
    >
      {kind === "lamp" && <Lamp accent={accent} />}
      {kind === "plant" && <Plant />}
      {kind === "frame" && <Frame accent={accent} />}
      {kind === "basket" && <Basket accent={accent} />}
      {kind === "ribbon" && <Ribbon accent={accent} />}
    </g>
  );
}
