// Private test build passcode gate. The passcode is never stored in plain text: we compare the
// SHA-256 of what was typed with the hash below and remember a pass on this device only.
const PASS_SHA256 = '5956af00ef18c9c14254d341ac9c538209041f9c16798893a1fcc965a1c29bb9';
const KEY = 'so-test-pass';

async function sha256(t: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function gate(): Promise<void> {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.id = 'passgate';
    wrap.innerHTML = `<form style="position:fixed;inset:0;z-index:100;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:#0d0c0b;color:#e9dfc8;font:16px Georgia,serif">
      <div style="letter-spacing:.3em;font-size:12px;color:#b89a5c">GAME BY CABLE · PRIVATE BUILD</div>
      <div style="font-size:28px;letter-spacing:.12em">SILENT OATH</div>
      <input id="passgate-in" type="password" autocomplete="current-password" placeholder="Passcode" style="padding:10px 14px;width:220px;background:#1a1816;border:1px solid #6a5a3a;color:#f2e8d0;border-radius:6px;font:16px Georgia,serif;text-align:center">
      <button style="padding:9px 26px;background:#b89a5c;border:0;border-radius:6px;color:#111;font:bold 14px Georgia,serif;letter-spacing:.1em;cursor:pointer">ENTER</button>
      <div id="passgate-msg" style="height:18px;font-size:13px;color:#d0705a"></div>
    </form>`;
    document.body.appendChild(wrap);
    const form = wrap.querySelector('form')!; const inp = wrap.querySelector('input')!; const msg = wrap.querySelector('#passgate-msg')!;
    inp.focus();
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if ((await sha256(inp.value.trim())) === PASS_SHA256) { localStorage.setItem(KEY, PASS_SHA256); wrap.remove(); resolve(); }
      else { msg.textContent = 'That passcode is not right.'; inp.select(); }
    });
  });
}

(async () => {
  if (localStorage.getItem(KEY) !== PASS_SHA256) await gate();
  await import('./main');
})();
