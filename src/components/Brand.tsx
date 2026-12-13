const CG_URL = "https://www.coingecko.com/en/api?utm_source=heygecko&utm_medium=referral";
const GT_URL = "https://www.geckoterminal.com/?utm_source=heygecko&utm_medium=referral";
const SOL_URL = "https://solana.com";

/** Small CoinGecko gecko mark, for inline mentions. */
export function CGMark({ size = 20 }: { size?: number }) {
  return <img src="/brand/cg-symbol.svg" alt="CoinGecko" width={size} height={size} className="cgmark" />;
}
export function SolanaLogo({ height = 22, word = true }: { height?: number; word?: boolean }) {
  return (
    <a className="sollogo" href={SOL_URL} target="_blank" rel="noreferrer" aria-label="Solana" style={{ ["--h" as string]: `${height}px` }}>
      <img src="/brand/solana.svg" alt="" height={height} /><b>{word ? "Solana" : ""}</b>
    </a>
  );
}

/** Big "Powered by CoinGecko × Solana" banner for the landing page. */
export function PoweredBanner() {
  return (
    <section className="pwb" aria-label="Powered by CoinGecko and Solana">
      <span className="pwb-k">Powered by</span>
      <a href={CG_URL} target="_blank" rel="noreferrer" aria-label="CoinGecko API"><img src="/brand/cgapi-lockup.svg" alt="CoinGecko API" className="pwb-cg" /></a>
      <span className="pwb-x">×</span>
      <SolanaLogo height={34} />
      <p>HeyGecko is a Solana analyst whose every number comes from the CoinGecko API and GeckoTerminal.</p>
    </section>
  );
}

/** Compact "Powered by" chip shown on every tool page. */
export function PoweredChip() {
  return (
    <div className="pwc">
      <span>Powered by</span>
      <a href={CG_URL} target="_blank" rel="noreferrer" aria-label="CoinGecko API"><img src="/brand/cgapi-lockup.svg" alt="CoinGecko API" height={22} /></a>
      <span>on</span>
      <SolanaLogo height={16} />
    </div>
  );
}

/** Global footer: CoinGecko + GeckoTerminal + Solana on every page. */
export default function Footer() {
  return (
    <footer className="ftr">
      <div className="ftr-logos">
        <span>Powered by</span>
        <a href={CG_URL} target="_blank" rel="noreferrer" aria-label="CoinGecko API"><img src="/brand/cgapi-lockup.svg" alt="CoinGecko API" className="f-cg" /></a>
        <span className="pwb-x">×</span>
        <SolanaLogo height={26} />
        <span className="ftr-dot" />
        <a href={GT_URL} target="_blank" rel="noreferrer" aria-label="GeckoTerminal"><img src="/brand/gt-lockup.svg" alt="GeckoTerminal" className="f-gt" /></a>
      </div>
      <p className="attr">
        Data provided by <a href={CG_URL} target="_blank" rel="noreferrer">CoinGecko</a> · On-chain data provided by <a href={GT_URL} target="_blank" rel="noreferrer">GeckoTerminal</a> · HeyGecko, built for the CoinGecko × Solana hackathon.
      </p>
    </footer>
  );
}
