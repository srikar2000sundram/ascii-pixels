// The page a friend opens to add a line to someone's picture. The invitation's code is after the "#".
(async () => {
const $ = id => document.getElementById(id), id = location.hash.slice(1), say = t => { $('said').textContent = t; };
addEventListener('hashchange', () => location.reload());
const api = async (path, data) => { const r = await fetch('api/groups/' + path, data && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }), d = await r.json().catch(() => null); if (!r.ok || !d) throw new Error(d?.error || (r.status === 429 ? 'That was a lot at once. Wait a minute and try again.' : 'That did not work. Please try again.')); return d; };
const why = e => e instanceof TypeError ? 'There is no connection. Please try again.' : e.message;
try { if (!/^[\w-]{8,40}$/.test(id)) throw new Error('This link is incomplete. Ask for it to be sent again.'); const g = await api(id); if (g.for) $('title').textContent = `Add your words for ${g.for}`; $('form').hidden = false; }
catch (e) { say(why(e)); return; }
$('send').onclick = async () => {
  const text = $('text').value.trim(); if (!text) { say('Write a few words first.'); $('text').focus(); return; }
  $('send').disabled = true; say('');
  try { await api(id + '/lines', { text, by: $('by').value.trim() }); if ($('text').value.trim() === text) $('text').value = ''; $('send').textContent = 'Add another line'; say('Thank you. Your words are in.'); } catch (e) { say(why(e)); } finally { $('send').disabled = false; }
};
$('text').onkeydown = $('by').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) $('send').click(); };
})();
