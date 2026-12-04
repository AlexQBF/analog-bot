/**
 * Пересыльщик для бота аналогов Vektor Sigma.
 * Telegram присылает сообщение сюда, воркер проверяет секрет и передаёт его скрипту Google Таблицы.
 * Сам ничего не решает и ничего не хранит.
 *
 * Секреты (Cloudflare → воркер → Settings → Variables and Secrets):
 *   RELAY_SECRET — тот же, что в свойствах скрипта таблицы
 *   SCRIPT_URL   — адрес веб-приложения скрипта, заканчивается на /exec
 */

const CODE_VERSION = '1.1 · 2';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === '/webhook') {
      if (!env.RELAY_SECRET || request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.RELAY_SECRET) {
        return new Response('forbidden', { status: 403 });
      }
      if (!env.SCRIPT_URL) return new Response('SCRIPT_URL is not set', { status: 500 });
      const body = await request.text();
      // Боту без режима приватности Telegram присылает все сообщения чата. Скрипту передаём только те,
      // что обращены к боту: личка, команда, упоминание через @ или ответ на сообщение бота. Остальное отбрасываем здесь.
      if (!addressed(body)) return new Response('ok');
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

function addressed(body) {
  let m;
  try { m = JSON.parse(body).message; } catch (e) { return false; }
  if (!m || !m.chat) return false;
  if (m.chat.type === 'private') return true;
  const marks = [].concat(m.entities || [], m.caption_entities || []);
  if (marks.some(x => x && (x.type === 'mention' || x.type === 'bot_command' || x.type === 'text_mention'))) return true;
  return !!(m.reply_to_message && m.reply_to_message.from && m.reply_to_message.from.is_bot);
}
