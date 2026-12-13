const FAQS = [
  ["How does HeyGecko use Solana?", "It is built around Solana. You can connect a Phantom, Solflare or Backpack wallet, or paste a Solana address, to get a roast or recap of it. Token checks and the daily update use Solana on-chain data from CoinGecko and GeckoTerminal. You can also record a token check on Solana or share it as a Blink."],
  ["Do I need a wallet to try it?", "No. Paste any public Solana address, or use the Try button for a sample wallet. Gecko Analysis and Today’s Update need no wallet at all."],
  ["Is connecting my wallet safe?", "Connecting only shares your public address. HeyGecko asks for a signature only if you press Record on Solana, which writes a memo, moves no tokens and costs the network fee. It never asks for your seed phrase, so don’t share it with anyone."],
  ["How do I switch to another wallet?", "Switch accounts inside your wallet extension and HeyGecko follows. If you have more than one wallet app installed, disconnect, press Connect and pick the one you want."],
  ["What happens to my wallet address?", "It is used to look up your holdings with CoinGecko, and Google’s Gemini may receive the resulting figures to write the text. You can stop this device remembering it by unticking “Remember this wallet”."],
  ["Where do the numbers come from?", "From the CoinGecko API, including GeckoTerminal on-chain data. Reports list their sources. The written summaries can contain mistakes, so check anything important."],
  ["What do mint and freeze authority mean?", "A live mint authority can create more of a token, which can shrink the value of yours. A live freeze authority can lock token accounts so holders can’t move their funds."],
  ["What does the 0 to 100 risk score mean?", "It counts warning signs, so higher is worse. Serious warnings add 22 points, medium ones 9 and minor ones 3, up to 100. On screen, 0 to 25 shows green, 26 to 55 orange and above 55 red. A low score is not a promise of safety."],
  ["What is GT Score?", "A 0 to 100 trust score from GeckoTerminal, based on a token’s pool, holder and contract signals. Here higher is better, the opposite of the risk score."],
  ["What is a honeypot?", "A token you can buy but may not be able to sell. HeyGecko warns you when GeckoTerminal flags one. No warning does not prove you can sell."],
  ["What is “Record on Solana” and what is a Blink?", "Record on Solana writes a short memo of your token check to the blockchain, signed by you, so anyone can verify on Solscan when you checked it. A Blink is a link that lets someone run the same check and record it from a wallet-enabled page."],
  ["Is this financial advice?", "No. HeyGecko explains data to help you understand it. What you buy, sell or hold is your decision."],
];

export default function Faq() {
  return (
    <section className="faq" id="faq" aria-labelledby="faq-h">
      <h2 id="faq-h">Questions people ask</h2>
      {FAQS.map(([q, a]) => (
        <details key={q} name="faq"><summary>{q}</summary><p>{a}</p></details>
      ))}
    </section>
  );
}
