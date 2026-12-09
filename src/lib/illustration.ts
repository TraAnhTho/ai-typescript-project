// 商品を登録するとき（と、種類を変えるとき）に、イラスト番号（1 か 2）を決める。
// 種類と名前だけで決まるので、同じ入力ならいつも同じ番号になる。決めた番号は列に保存する。
export function chooseIllustrationNo(kind: string, name: string): 1 | 2 {
  let hash = 2166136261;
  for (const char of `${kind}:${name}`) {
    hash ^= char.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash % 2 === 0 ? 1 : 2;
}
