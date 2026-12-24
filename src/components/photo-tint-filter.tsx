export function PhotoTintFilter({ id, hex }: { id: string; hex: string }) {
  return (
    <filter id={id} colorInterpolationFilters="sRGB">
      <feFlood floodColor={hex} result="flood" />
      <feComposite in="flood" in2="SourceAlpha" operator="in" result="tint" />
      <feBlend in="tint" in2="SourceGraphic" mode="color" />
    </filter>
  );
}
