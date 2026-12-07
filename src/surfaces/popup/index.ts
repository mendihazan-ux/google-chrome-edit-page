import type { MsgResponse } from '../../contracts';

const $ = (id: string) => document.getElementById(id)!;
$('version').textContent = `גרסה ${__VERSION__}`;

chrome.runtime.sendMessage({ t: 'core.ping' })
  .then((r: MsgResponse['core.ping']) => {
    $('status').textContent = r?.ok ? 'Core פעיל' : 'אין תשובה מהרקע';
    $('status').className = r?.ok ? 'ok' : 'bad';
  })
  .catch(() => { $('status').textContent = 'אין תשובה מהרקע'; $('status').className = 'bad'; });
