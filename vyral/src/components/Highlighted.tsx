/** 指定した単語だけ色を変えて表示する */
export const splitHighlight = (text: string, words: string[]) => {
  if (words.length === 0) return [{ text, hit: false }];
  const escaped = [...words]
    .sort((a, b) => b.length - a.length)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  // 括弧つきの split なので、奇数番目が一致した部分になる
  return text
    .split(new RegExp(`(${escaped.join("|")})`, "gi"))
    .map((t, i) => ({ text: t, hit: i % 2 === 1 }))
    .filter((t) => t.text !== "");
};

export const Highlighted: React.FC<{ text: string; words: string[]; color: string }> = ({ text, words, color }) => (
  <>
    {splitHighlight(text, words).map((t, i) => (
      <span key={i} style={t.hit ? { color } : undefined}>
        {t.text}
      </span>
    ))}
  </>
);
