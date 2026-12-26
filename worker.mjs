// What Cloudflare runs: the website as OpenNext builds it, plus a timer that looks for crypto payments, so that an
// order is also settled when the customer has closed the page. The times are under "triggers" in wrangler.jsonc.
import website from './.open-next/worker.js';

const worker = {
  fetch: website.fetch,
  async scheduled(_event, env, ctx) {
    const answer = await website.fetch(new Request('https://timer.invalid/api/payments/check', { method: 'POST' }), env, ctx);
    if (!answer.ok) console.error(`Checking payments answered ${answer.status}`);
  },
};
export default worker;
