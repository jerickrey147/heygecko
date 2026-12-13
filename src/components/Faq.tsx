const FAQS = [
  ["How does HeyGecko use Solana?", "It is built around Solana. You can connect a Phantom, Solflare or Backpack wallet, or paste a Solana address, to get a roast or recap of it. Token checks and the daily update use Solana on-chain data from CoinGecko and GeckoTerminal."],
  ["Do I need a wallet to try it?", "No. Paste any public Solana address, or use the Try button for a sample wallet. Gecko Analysis and Today’s Update need no wallet at all."],
  ["Is connecting my wallet safe?", "HeyGecko only reads your public address. It never asks you to sign or send anything, and it never asks for your seed phrase. Don’t share that phrase with anyone."],
  ["How do I switch to another wallet?", "Switch accounts inside your wallet extension and HeyGecko follows. If you have more than one wallet app installed, disconnect, press Connect and pick the one you want."],
  ["What happens to my wallet address?", "It is used to look up your holdings with CoinGecko, and Google’s Gemini may receive the resulting figures to write the text. You can stop this device remembering it by unticking “Remember this wallet”."],
  ["Where do the numbers come from?", "From the CoinGecko API, including GeckoTerminal on-chain data. Reports list their sources. The written summaries can contain mistakes, so check anything important."],
  ["What do mint and freeze authority mean?", "A live mint authority can create more of a token, which can shrink the value of yours. A live freeze authority can lock token accounts so holders can’t move their funds."],
  ["What are the risk score and GT Score?", "The risk score runs from 0 to 100, and higher means more warning signs. GT Score is GeckoTerminal’s trust score, where higher is better. Neither guarantees a token is safe."],
  ["Is this financial advice?", "No. HeyGecko explains data to help you understand it. What you buy, sell or hold is your decision."],
];

export default function Faq() {
  return (
    <section className="faq" aria-labelledby="faq-h">
      <h2 id="faq-h">Questions people ask</h2>
      {FAQS.map(([q, a]) => (
        <details key={q} name="faq"><summary>{q}</summary><p>{a}</p></details>
      ))}
    </section>
  );
}
