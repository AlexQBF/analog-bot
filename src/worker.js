/**
 * Пересыльщик для бота аналогов Vektor Sigma.
 * Telegram присылает сообщение сюда, воркер проверяет секрет и передаёт его скрипту Google Таблицы.
 * Сам ничего не решает и ничего не хранит.
 *
 * Секреты (Cloudflare → воркер → Settings → Variables and Secrets):
 *   RELAY_SECRET — тот же, что в свойствах скрипта таблицы
 *   SCRIPT_URL   — адрес веб-приложения скрипта, заканчивается на /exec
 */

const CODE_VERSION = '1.0 · 1';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === '/webhook') {
      if (!env.RELAY_SECRET || request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.RELAY_SECRET) {
        return new Response('forbidden', { status: 403 });
      }
      if (!env.SCRIPT_URL) return new Response('SCRIPT_URL is not set', { status: 500 });
      const body = await request.text();
      const target = env.SCRIPT_URL + (env.SCRIPT_URL.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(env.RELAY_SECRET);
      // Telegram ждёт ответ быстро, а подбор идёт до двух минут: отвечаем сразу, скрипту передаём в фоне.
      ctx.waitUntil(
        fetch(target, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, redirect: 'follow' })
          .catch(e => console.log('relay failed: ' + e.message)),
      );
      return new Response('ok');
    }
    return new Response('Пересыльщик бота аналогов, версия ' + CODE_VERSION);
  },
};
