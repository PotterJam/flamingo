export function files(load, snapshot) {
  const $ = id => document.getElementById(id);
  const list = $('files');
  let current = '', saved, revision;
  const dirty = () => saved !== snapshot();
  const discard = () => !dirty() || confirm('Discard unsaved changes?');
  const status = () => { $('status').textContent = dirty() ? 'Unsaved changes' : 'Saved'; };

  async function run(action) {
    document.body.inert = true;
    try {
      await action();
    } catch (error) {
      alert(error.message);
    } finally {
      list.value = current;
      document.body.inert = false;
    }
  }

  async function open(id) {
    const response = await fetch(`/levels/${id}`);
    if (!response.ok) throw Error(await response.text());
    const level = await response.json();
    revision = response.headers.get('x-revision');
    current = id;
    saved = JSON.stringify(level);
    load(level);
  }

  function create() {
    current = '';
    list.value = '';
    saved = null;
    load({ version: 1, name: 'Untitled', bounds: [[0,0],[1800,0],[1800,1080],[0,1080]], walls: [], markers: [], floors: [], decals: [] });
  }

  async function save(id) {
    if (!id) {
      id = prompt('Filename without .json', $('name').value.toLowerCase().replace(/[^a-z0-9]+/g, '_'));
      if (!id) return;
      if (!/^[a-z0-9_-]+$/.test(id)) throw Error('Use lowercase letters, numbers, _ or -');
      if ([...list.options].some(option => option.value === id)) throw Error('File already exists. Choose another name.');
    }
    const body = snapshot();
    const headers = {'Content-Type':'application/json', 'X-Revision': current === id ? revision : 'new'};
    const response = await fetch(`/levels/${id}`, {method: 'PUT', body, headers});
    if (!response.ok) throw Error(await response.text());
    revision = response.headers.get('x-revision');
    if (current !== id) list.add(new Option(id, id));
    current = id;
    saved = body;
    status();
  }

  window.onbeforeunload = e => { if (dirty()) e.preventDefault(); };
  list.onchange = () => run(() => discard() && open(list.value));
  $('new').onclick = () => { if (discard()) create(); };
  $('save').onclick = () => run(() => save(current));
  $('copy').onclick = () => run(() => save());
  run(async () => {
    const ids = await (await fetch('/levels')).json();
    for (const id of ids) list.add(new Option(id, id));
    if (ids.length) await open(ids.includes('gearset_office') ? 'gearset_office' : ids[0]);
    else create();
  });
  return { status };
}
