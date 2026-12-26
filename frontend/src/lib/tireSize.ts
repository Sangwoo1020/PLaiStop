export type TireSize = { width: number; aspect: number; rim: number };

const SEPARATED = /^(\d{3})[\s/-]+(\d{2})[\s/-]*Z?R?[\s/-]*(\d{2})$/;
const COMPACT = /^(\d{3})(\d{2})Z?R?(\d{2})$/;

/** 사람이 적는 여러 표기를 읽는다. 백엔드의 TireSize.parse와 같은 규칙. */
export function parseTireSize(input: string): TireSize | null {
  const s = input.trim().toUpperCase();
  const m = SEPARATED.exec(s) ?? COMPACT.exec(s);
  if (!m) return null;
  const size = { width: Number(m[1]), aspect: Number(m[2]), rim: Number(m[3]) };
  const plausible =
    size.width >= 125 && size.width <= 355 && size.width % 5 === 0 &&
    size.aspect >= 20 && size.aspect <= 85 && size.aspect % 5 === 0 &&
    size.rim >= 12 && size.rim <= 24;
  return plausible ? size : null;
}

export const sizeLabel = (s: TireSize) => `${s.width}/${s.aspect}R${s.rim}`;
export const sizeSlug = (s: TireSize) => `${s.width}-${s.aspect}R${s.rim}`;
