async function saveToFile(){
  const content = generateDataJS();
  try{
    await fetch('/save', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ file:'data.js', content })
    });
  }catch(e){}
}

function slugCifra(s){
  return (s || '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[^a-z0-9\s-]/g,'')
    .replace(/\s+/g,'-')
    .replace(/-+/g,'-')
    .replace(/^-|-$/g,'');
}

function cifraUrl(interprete, musica){
  const i = slugCifra(interprete);
  const m = slugCifra(musica);
  return `https://www.cifraclub.com.br/${i}/${m}/imprimir.html`;
}

function generateDataJS(){
  const lines = ['const REPERTORIO ='];
  lines.push('[');
  REPERTORIO.forEach((s, i) => {
    const comma = i < REPERTORIO.length - 1 ? ',' : '';
    lines.push('   {');
    lines.push(`      "musica":${JSON.stringify(s.musica)},`);
    lines.push(`      "genero":${JSON.stringify(s.genero)},`);
    lines.push(`      "genero2":${JSON.stringify(s.genero2)},`);
    lines.push(`      "tipo":${JSON.stringify(s.tipo)},`);
    lines.push(`      "conhecimento":${JSON.stringify(s.conhecimento)},`);
    lines.push(`      "interprete":${JSON.stringify(s.interprete)}`);
    lines.push(`   }${comma}`);
  });
  lines.push('];');
  return lines.join('\n');
}

const state = { search: '', genero: new Set(), genero2: new Set(), tipo: new Set(), interprete: '' };

function uniqueSorted(key){
  const values = REPERTORIO.map(d => d[key]);
  const filled = values.filter(Boolean).sort((a,b)=>a.localeCompare(b,'pt-BR'));
  const hasNull = values.some(v => !v);
  if(hasNull) filled.push('(vazio)');
  return [...new Set(filled)];
}

const paletteGenero = ['#16322D','#9A3B3B','#3E6B5C','#B0722F','#4A5A8C','#7A4A6E','#2E6E6B','#8C5A2E','#5C4A8C','#6B7A2E','#8C2E4A'];
function colorFor(name, list, palette){
  const idx = list.indexOf(name);
  return palette[idx % palette.length];
}

function buildChips(container, list, key, palette){
  container.innerHTML = '';
  list.forEach(name => {
    const btn = document.createElement('button');
    btn.className = 'chip' + (key === 'tipo' ? ' tipo' : '');
    btn.type = 'button';
    if(palette){ btn.style.setProperty('--chip-color', colorFor(name, list, palette)); }
    if(state[key].has(name)) btn.classList.add('active');
    btn.innerHTML = `<span class="dot"></span>${name}`;
    btn.addEventListener('click', () => {
      if(state[key].has(name)) state[key].delete(name);
      else state[key].add(name);
      btn.classList.toggle('active');
      render();
    });
    container.appendChild(btn);
  });
}

const interpreteSelect = document.getElementById('interpreteSelect');

function rebuildFilters(){
  const generos = uniqueSorted('genero');
  const generos2 = uniqueSorted('genero2');
  const tipos = uniqueSorted('tipo');
  const interpretes = uniqueSorted('interprete');

  buildChips(document.getElementById('chipsGenero'), generos, 'genero', paletteGenero);
  buildChips(document.getElementById('chipsGenero2'), generos2, 'genero2', paletteGenero);
  buildChips(document.getElementById('chipsTipo'), tipos, 'tipo', null);

  const prevInterprete = state.interprete;
  interpreteSelect.innerHTML = '<option value="">Todos os intérpretes</option>';
  interpretes.forEach(name => {
    const opt = document.createElement('option');
    opt.value = name;
    opt.textContent = name;
    interpreteSelect.appendChild(opt);
  });
  interpreteSelect.value = prevInterprete;
  interpreteSelect.classList.toggle('active', !!state.interprete);

  const genList = document.getElementById('generoList');
  genList.innerHTML = generos.map(g => `<option value="${g}">`).join('');
  const tipList = document.getElementById('tipoList');
  tipList.innerHTML = tipos.map(t => `<option value="${t}">`).join('');
  const intList = document.getElementById('interpreteList');
  intList.innerHTML = interpretes.map(i => `<option value="${i}">`).join('');

  document.getElementById('statGeneros').textContent = generos.length;
  document.getElementById('statArtistas').textContent = interpretes.length;
  document.getElementById('statTotal').textContent = REPERTORIO.length;
}

interpreteSelect.addEventListener('change', (e) => {
  state.interprete = e.target.value;
  interpreteSelect.classList.toggle('active', !!state.interprete);
  render();
});

document.querySelectorAll('[data-clear]').forEach(btn => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.clear;
    if(key === 'interprete'){
      state.interprete = '';
      interpreteSelect.value = '';
      interpreteSelect.classList.remove('active');
    } else {
      state[key].clear();
    }
    rebuildFilters();
    render();
  });
});

document.getElementById('searchInput').addEventListener('input', (e) => {
  state.search = e.target.value.trim().toLowerCase();
  render();
});

// ---------- tabs ----------
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById('panel' + tab.dataset.tab.charAt(0).toUpperCase() + tab.dataset.tab.slice(1)).classList.add('active');
  });
});

// ---------- add-song form ----------

addForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const musica = document.getElementById('fMusica').value.trim();
  if(!musica) return;
  REPERTORIO.push({
    musica,
    interprete: document.getElementById('fInterprete').value.trim() || null,
    genero: document.getElementById('fGenero').value.trim() || null,
    genero2: null,
    tipo: document.getElementById('fTipo').value.trim() || null,
    conhecimento: document.getElementById('fConhecimento').value || null,
  });
  await saveToFile();
  addForm.reset();
  rebuildFilters();
  render();

  const msg = document.getElementById('addMsg');
  msg.textContent = `"${musica}" adicionada ao repertório.`;
  msg.classList.add('show');
  setTimeout(() => msg.classList.remove('show'), 3200);
});

function removeSong(index){
  REPERTORIO.splice(index, 1);
  saveToFile();
  rebuildFilters();
  render();
}

function normalize(s){
  return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
}

function matches(d){
  if(state.genero.size){
    const match = state.genero.has(d.genero) || (state.genero.has('(vazio)') && !d.genero);
    if(!match) return false;
  }
  if(state.genero2.size){
    const match = state.genero2.has(d.genero2) || (state.genero2.has('(vazio)') && !d.genero2);
    if(!match) return false;
  }
  if(state.tipo.size){
    const match = state.tipo.has(d.tipo) || (state.tipo.has('(vazio)') && !d.tipo);
    if(!match) return false;
  }
  if(state.interprete && d.interprete !== state.interprete) return false;
  if(state.search){
    const q = normalize(state.search);
    const hay = normalize(d.musica + ' ' + (d.interprete||''));
    if(!hay.includes(q)) return false;
  }
  return true;
}

function knowClass(c){
  if(!c) return 'know-none';
  const v = c.toLowerCase();
  if(v.includes('mem')) return 'know-memoria';
  if(v.includes('cifra')) return 'know-cifra';
  return 'know-none';
}

// ---------- edit modal ----------
const editOverlay = document.getElementById('editOverlay');
const editForm = document.getElementById('editForm');
let editingSong = null;

function openEdit(song){
  editingSong = song;
  document.getElementById('eMusica').value = song.musica || '';
  document.getElementById('eInterprete').value = song.interprete || '';
  document.getElementById('eGenero').value = song.genero || '';
  document.getElementById('eTipo').value = song.tipo || '';
  document.getElementById('eConhecimento').value = song.conhecimento || '';
  editOverlay.classList.add('open');
}

function closeEdit(){
  editOverlay.classList.remove('open');
  editingSong = null;
}

document.getElementById('editClose').addEventListener('click', closeEdit);
document.getElementById('editCancel').addEventListener('click', closeEdit);
editOverlay.addEventListener('click', (e) => { if(e.target === editOverlay) closeEdit(); });

editForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if(!editingSong) return;

  editingSong.musica = document.getElementById('eMusica').value.trim();
  editingSong.interprete = document.getElementById('eInterprete').value.trim() || null;
  editingSong.genero = document.getElementById('eGenero').value.trim() || null;
  editingSong.tipo = document.getElementById('eTipo').value.trim() || null;
  editingSong.conhecimento = document.getElementById('eConhecimento').value || null;

  await saveToFile();
  closeEdit();
  rebuildFilters();
  render();
});

function render(){
  const filtered = REPERTORIO.filter(matches).sort((a,b)=>a.musica.localeCompare(b.musica,'pt-BR'));
  const list = document.getElementById('trackList');
  document.getElementById('resultCount').textContent = filtered.length;

  if(!filtered.length){
    list.innerHTML = `<div class="empty-state"><div class="big">Silêncio no palco</div>Nenhuma música bate com esse filtro. Tenta ajustar a busca.</div>`;
    return;
  }

  list.innerHTML = filtered.map((d, i) => {
    const realIndex = REPERTORIO.indexOf(d);
    return `
    <div class="track" data-index="${realIndex}">
      <div class="track-num">${String(i+1).padStart(2,'0')}</div>
      <div class="track-main">
        <div class="track-title">${d.musica}</div>
        <div class="track-artist">${d.interprete || 'Intérprete não informado'}</div>
      </div>
      <div class="track-tags">
        ${d.genero ? `<span class="tag tag-genero">${d.genero}</span>` : ''}
        ${d.genero2 ? `<span class="tag tag-genero">${d.genero2}</span>` : ''}
        ${d.tipo ? `<span class="tag tag-tipo">${d.tipo}</span>` : ''}
      </div>
      <div class="track-know ${knowClass(d.conhecimento)}" title="${d.conhecimento || ''}"></div>
      <a class="track-cifra" href="${cifraUrl(d.interprete, d.musica)}" target="_blank" title="Abrir no Cifra Club" onclick="event.stopPropagation()">Cifra</a>
      <button class="track-remove" title="Remover" onclick="event.stopPropagation(); removeSong(${realIndex})">×</button>
    </div>`;
  }).join('');

  list.querySelectorAll('.track').forEach(el => {
    el.addEventListener('click', () => {
      const idx = parseInt(el.dataset.index);
      openEdit(REPERTORIO[idx]);
    });
  });
}

rebuildFilters();
render();

document.getElementById('btnPrint').addEventListener('click', () => {
  const params = new URLSearchParams();
  if(state.genero.size) params.set('genero', [...state.genero].join(','));
  if(state.genero2.size) params.set('genero2', [...state.genero2].join(','));
  if(state.tipo.size) params.set('tipo', [...state.tipo].join(','));
  if(state.interprete) params.set('interprete', state.interprete);
  if(state.search) params.set('q', state.search);
  const qs = params.toString();
  window.open('imprimir.html' + (qs ? '?' + qs : ''), '_blank');
});
