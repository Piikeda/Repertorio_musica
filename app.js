function capitalize(s){ return (s||'').replace(/\b\w/g, c => c.toUpperCase()); }

// ---------- sort prefs (localStorage) ----------
const SORT_REPO_KEY = 'repertorio_repo_sort_v1';
const SORT_REPO_SONG_KEY = 'repertorio_repo_song_sort_v1';

function getSortPref(key, fallback){
  try{ return localStorage.getItem(key) || fallback; }catch(e){ return fallback; }
}
function setSortPref(key, val){
  try{ localStorage.setItem(key, val); }catch(e){}
}

let repoSort = getSortPref(SORT_REPO_KEY, 'manual');
let repoSortDir = getSortPref(SORT_REPO_KEY + '_dir', 'asc');
let repoSongSort = getSortPref(SORT_REPO_SONG_KEY, 'manual');
let repoSongSortDir = getSortPref(SORT_REPO_SONG_KEY + '_dir', 'asc');

function toggleRepoDir(){
  repoSortDir = repoSortDir === 'asc' ? 'desc' : 'asc';
  setSortPref(SORT_REPO_KEY + '_dir', repoSortDir);
  renderRepoList();
}
function toggleRepoSongDir(){
  repoSongSortDir = repoSongSortDir === 'asc' ? 'desc' : 'asc';
  setSortPref(SORT_REPO_SONG_KEY + '_dir', repoSongSortDir);
  if(activeRepoId){
    const repo = REPERTORIOS.find(r => r.id === activeRepoId);
    if(repo) renderRepoDetailSongs(repo);
  }
}

function sortRepoList(list){
  if(repoSort === 'nome') list.sort((a,b) => a.nome.localeCompare(b.nome,'pt-BR'));
  else if(repoSort === 'qtd') list.sort((a,b) => a.musicas.length - b.musicas.length);
  if(repoSort !== 'manual' && repoSortDir === 'desc') list.reverse();
  return list;
}

function sortRepoSongs(songs){
  if(repoSongSort === 'musica') songs.sort((a,b) => a.musica.localeCompare(b.musica,'pt-BR'));
  else if(repoSongSort === 'interprete') songs.sort((a,b) => (a.interprete||'').localeCompare(b.interprete||'','pt-BR'));
  else if(repoSongSort === 'genero') songs.sort((a,b) => (a.genero||'').localeCompare(b.genero||'','pt-BR'));
  if(repoSongSort !== 'manual' && repoSongSortDir === 'desc') songs.reverse();
  return songs;
}

const filters = new SongFilters({
  onFilter: render
});

function rebuildFilters(){
  const cfg = filters.rebuild({
    chipsGenero: document.getElementById('chipsGenero'),
    chipsGenero2: document.getElementById('chipsGenero2'),
    chipsTipo: document.getElementById('chipsTipo'),
    chipsConhecimento: document.getElementById('chipsConhecimento'),
    interpreteSelect: document.getElementById('interpreteSelect'),
    repertorioSelect: document.getElementById('repertorioSelect'),
    datalists: {
      genero: document.getElementById('generoList'),
      genero2: document.getElementById('genero2List'),
      tipo: document.getElementById('tipoList'),
      interprete: document.getElementById('interpreteList')
    }
  });

  document.getElementById('statGeneros').textContent = cfg.generos.length;
  document.getElementById('statGeneros2').textContent = cfg.generos2.length;
  document.getElementById('statArtistas').textContent = cfg.interpretes.length;
  document.getElementById('statTotal').textContent = MUSICA.length;
}

document.getElementById('interpreteSelect').addEventListener('change', (e) => {
  filters.state.interprete = e.target.value;
  document.getElementById('interpreteSelect').classList.toggle('active', !!filters.state.interprete);
  render();
});

document.getElementById('repertorioSelect').addEventListener('change', (e) => {
  filters.state.repertorio = e.target.value;
  document.getElementById('repertorioSelect').classList.toggle('active', !!filters.state.repertorio);
  render();
});

document.querySelectorAll('[data-clear]').forEach(btn => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.clear;
    if(key === 'interprete'){
      filters.state.interprete = '';
      document.getElementById('interpreteSelect').value = '';
      document.getElementById('interpreteSelect').classList.remove('active');
    } else if(key === 'repertorio'){
      filters.state.repertorio = '';
      document.getElementById('repertorioSelect').value = '';
      document.getElementById('repertorioSelect').classList.remove('active');
    } else if(key === 'karaoke'){
      filters.state.karaoke = false;
      document.getElementById('karaokeFilter').checked = false;
    } else {
      filters.state[key].clear();
    }
    rebuildFilters();
    render();
  });
});

document.querySelectorAll('.filter-block.collapsible > .filter-label').forEach(label => {
  label.addEventListener('click', (e) => {
    if(e.target.closest('.clear-btn')) return;
    label.parentElement.classList.toggle('collapsed');
  });
});

document.getElementById('karaokeFilter').addEventListener('change', (e) => {
  filters.state.karaoke = e.target.checked;
  render();
});

document.getElementById('searchInput').addEventListener('input', (e) => {
  filters.state.search = e.target.value.trim().toLowerCase();
  render();
});

// ---------- tabs ----------
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById('panel' + tab.dataset.tab.charAt(0).toUpperCase() + tab.dataset.tab.slice(1)).classList.add('active');
    if(tab.dataset.tab === 'repertorios') renderRepoList();
  });
});

// ---------- add-song form ----------

addForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const musica = document.getElementById('fMusica').value.trim();
  if(!musica) return;
  if(!confirm('Adicionar "' + musica + '" ao repertório?')) return;
  const maxId = MUSICA.reduce((m, s) => Math.max(m, s.id || 0), 0);
  MUSICA.push({
    id: maxId + 1,
    musica,
    interprete: document.getElementById('fInterprete').value.trim() || null,
    genero: document.getElementById('fGenero').value.trim() || null,
    genero2: null,
    tipo: document.getElementById('fTipo').value.trim() || null,
    conhecimento: document.getElementById('fConhecimento').value || null,
    conteudo: '',
    link: document.getElementById('fLink').value.trim() || '',
    linkKaraoke: document.getElementById('fLinkKaraoke').value.trim() || '',
  });
  await saveToFile();
  addForm.reset();
  rebuildFilters();
  render();
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelector('[data-tab="filtrar"]').classList.add('active');
  document.getElementById('panelFiltrar').classList.add('active');

  const msg = document.getElementById('addMsg');
  msg.textContent = `"${musica}" adicionada ao repertório.`;
  msg.classList.add('show');
  setTimeout(() => msg.classList.remove('show'), 3200);
});

function removeSong(index){
  if(!confirm('Remover esta música do repertório?')) return;
  MUSICA.splice(index, 1);
  saveToFile();
  rebuildFilters();
  render();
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
  document.getElementById('eGenero2').value = song.genero2 || '';
  document.getElementById('eTipo').value = song.tipo || '';
  document.getElementById('eConhecimento').value = song.conhecimento || '';
  document.getElementById('eLink').value = song.link || '';
  document.getElementById('eLinkKaraoke').value = song.linkKaraoke || '';
  editOverlay.classList.add('open');
}

function closeEdit(){
  editOverlay.classList.remove('open');
  editingSong = null;
}

document.getElementById('editClose').addEventListener('click', closeEdit);
document.getElementById('editCancel').addEventListener('click', closeEdit);


editForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if(!editingSong) return;
  if(!confirm('Salvar alterações?')) return;

  editingSong.musica = document.getElementById('eMusica').value.trim();
  editingSong.interprete = document.getElementById('eInterprete').value.trim() || null;
  editingSong.genero = document.getElementById('eGenero').value.trim() || null;
  editingSong.genero2 = document.getElementById('eGenero2').value.trim() || null;  
  editingSong.tipo = document.getElementById('eTipo').value.trim() || null;
  editingSong.conhecimento = document.getElementById('eConhecimento').value || null;
  editingSong.link = document.getElementById('eLink').value.trim() || '';
  editingSong.linkKaraoke = document.getElementById('eLinkKaraoke').value.trim() || '';

  await saveToFile();
  closeEdit();
  rebuildFilters();
  render();
});

// ---------- conteudo modal ----------
let conteudoSong = null;
let conteudoLista = [];   // lista filtrada/ordenada no momento em que o modal abriu
let conteudoPos = -1;     // posição da música atual nessa lista

// Cifra é exibida em caixas lado a lado:
//  • desktop/notebook: 30 linhas por caixa
//  • tablet / iPad (641–1280px): 20 linhas por caixa (10 a menos)
//  • celular em pé (≤640px): 1 caixa só, com o texto inteiro
// São no máximo 3 caixas; a última leva todo o resto.
const CIFRA_LINHAS = 30;
const CIFRA_LINHAS_TABLET = 20;
const CIFRA_CAIXAS = 3;
const MQ_TABLET = '(min-width:641px) and (max-width:1280px)';

function telaEstreita(){
  return window.matchMedia('(max-width:640px)').matches;
}

function telaTablet(){
  return window.matchMedia(MQ_TABLET).matches;
}

function linhasPorCaixa(){
  return telaTablet() ? CIFRA_LINHAS_TABLET : CIFRA_LINHAS;
}

function splitConteudo(texto){
  const porCaixa = linhasPorCaixa();
  const linhas = (texto || '').split('\n');
  const partes = [];
  for(let i = 0; i < CIFRA_CAIXAS; i++){
    const inicio = i * porCaixa;
    if(inicio >= linhas.length) break;
    // a última caixa leva todo o resto
    const fim = (i === CIFRA_CAIXAS - 1) ? linhas.length : inicio + porCaixa;
    partes.push(linhas.slice(inicio, fim).join('\n'));
    if(fim >= linhas.length) break;
  }
  return partes.length ? partes : [''];
}

function joinConteudo(){
  return Array.prototype.filter.call(arguments, p => p && p.length).join('\n');
}

// texto atual das caixas, na ordem
function valorConteudo(){
  return joinConteudo(
    document.getElementById('cConteudo').value,
    document.getElementById('cConteudo2').value,
    document.getElementById('cConteudo3').value
  );
}

// só mostra as caixas que têm texto
function atualizarSplitConteudo(){
  document.getElementById('cConteudo2Label').hidden =
    document.getElementById('cConteudo2').value.length === 0;
  document.getElementById('cConteudo3Label').hidden =
    document.getElementById('cConteudo3').value.length === 0;
}

function openConteudo(index){
  const alvo = MUSICA[index];
  if(!alvo) return;
  // a navegação < > segue a lista como está na tela (filtro + ordenação)
  conteudoLista = getListaOrdenada();
  conteudoPos = conteudoLista.indexOf(alvo);
  if(conteudoPos < 0){ // não estava na lista filtrada: navega só nela
    conteudoLista = [alvo];
    conteudoPos = 0;
  }
  aplicarConteudo();
  document.getElementById('conteudoOverlay').classList.add('open');
}

function aplicarConteudo(){
  conteudoSong = conteudoLista[conteudoPos];
  document.getElementById('cMusica').textContent = conteudoSong.musica;
  // em tela estreita não divide: 1 caixa com o texto inteiro
  const partes = telaEstreita()
    ? [conteudoSong.conteudo || '']
    : splitConteudo(conteudoSong.conteudo);
  document.getElementById('cConteudo').value = partes[0] || '';
  document.getElementById('cConteudo2').value = partes[1] || '';
  document.getElementById('cConteudo3').value = partes[2] || '';
  atualizarSplitConteudo();
  atualizarNavConteudo();
}

function atualizarNavConteudo(){
  const total = conteudoLista.length;
  document.getElementById('conteudoPosLabel').textContent =
    total > 1 ? `${conteudoPos + 1} / ${total}` : '';
  document.getElementById('conteudoPrev').disabled = conteudoPos <= 0;
  document.getElementById('conteudoNext').disabled = conteudoPos >= total - 1;
}

function navegarConteudo(delta){
  const nova = conteudoPos + delta;
  if(nova < 0 || nova >= conteudoLista.length) return;
  // não perde edição não salva sem avisar
  const atual = valorConteudo();
  if(conteudoSong && atual !== (conteudoSong.conteudo || '')){
    if(!confirm('Há alterações não salvas nesta cifra. Navegar mesmo assim?')) return;
  }
  conteudoPos = nova;
  aplicarConteudo();
}

function closeConteudo(){
  document.getElementById('conteudoOverlay').classList.remove('open');
  conteudoSong = null;
  conteudoLista = [];
  conteudoPos = -1;
}

document.getElementById('conteudoClose').addEventListener('click', closeConteudo);
document.getElementById('conteudoCancel').addEventListener('click', closeConteudo);
document.getElementById('conteudoPrev').addEventListener('click', () => navegarConteudo(-1));
document.getElementById('conteudoNext').addEventListener('click', () => navegarConteudo(1));

// setas do teclado navegam enquanto o modal estiver aberto
document.addEventListener('keydown', e => {
  if(!document.getElementById('conteudoOverlay').classList.contains('open')) return;
  if(e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
  if(e.key === 'ArrowLeft'){ e.preventDefault(); navegarConteudo(-1); }
  else if(e.key === 'ArrowRight'){ e.preventDefault(); navegarConteudo(1); }
});


document.getElementById('conteudoForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if(!conteudoSong) return;
  if(!confirm('Salvar conteúdo?')) return;
  conteudoSong.conteudo = valorConteudo();
  await saveToFile();
  closeConteudo();
  render();
});

// Lista exibida na tela: filtro atual + ordenação escolhida.
// Usada pelo render e pela navegação < > do modal de conteúdo.
function getListaOrdenada(){
  const filtered = filters.getFiltered();
  const sortKey = document.getElementById('sortSelect').value;
  if(sortKey === 'idAsc') filtered.sort((a,b) => a.id - b.id);
  else if(sortKey === 'idDesc') filtered.sort((a,b) => b.id - a.id);
  else if(sortKey === 'musica') filtered.sort((a,b) => (a.musica||'').localeCompare(b.musica||'','pt-BR'));
  else if(sortKey === 'interprete') filtered.sort((a,b) => (a.interprete||'').localeCompare(b.interprete||'','pt-BR'));
  else if(sortKey === 'genero') filtered.sort((a,b) => (a.genero||'').localeCompare(b.genero||'','pt-BR'));
  else if(sortKey === 'tipo') filtered.sort((a,b) => (a.tipo||'').localeCompare(b.tipo||'','pt-BR'));
  return filtered;
}

function render(){
  // Item "Ordem do repertório" no seletor de ordenação: aparece (e é
  // selecionado) só quando há repertório filtrado; some ao limpar o filtro.
  const sortSel = document.getElementById('sortSelect');
  const optRepo = sortSel.querySelector('option[value="repertorio"]');
  if(optRepo){
    const temRepo = !!filters.state.repertorio;
    optRepo.hidden = !temRepo;
    if(!temRepo && sortSel.value === 'repertorio') sortSel.value = 'default';
    else if(temRepo && sortSel.value === 'default') sortSel.value = 'repertorio';
  }

  const filtered = getListaOrdenada();
  const list = document.getElementById('trackList');
  document.getElementById('resultCount').textContent = filtered.length;

  if(!filtered.length){
    list.innerHTML = `<div class="empty-state"><div class="big">Silêncio no palco</div>Nenhuma música bate com esse filtro. Tenta ajustar a busca.</div>`;
    return;
  }

  list.innerHTML = filtered.map((d, i) => {
    const realIndex = MUSICA.indexOf(d);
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
      </div>
      <div class="track-tipo">${d.tipo ? `<span class="tag tag-tipo">${d.tipo}</span>` : ''}</div>
      <div class="track-know ${knowClass(d.conhecimento)}" title="${d.conhecimento || ''}"></div>
      <div class="track-cifras">
        <a class="track-cifra" href="${cifraUrl(d.interprete, d.musica)}" target="_blank" title="Abrir no Cifra Club" onclick="event.stopPropagation()">Cifra</a>
        <a class="track-cifra track-cifra2" href="${d.linkCifra2 || cifra2Url(d.interprete, d.musica)}" target="_blank" title="Cifra 2" onclick="event.stopPropagation()">Cifra 2</a>
      </div>
      <button class="track-link ${d.link ? 'has-link' : ''}" title="Acompanhamento" onclick="event.stopPropagation(); ${d.link ? `window.open('${d.link}','_blank')` : ''}">⛓</button>
      ${d.linkKaraoke ? `<a class="track-karaoke" href="${d.linkKaraoke}" target="_blank" title="Abrir karaoke" onclick="event.stopPropagation()">🎤</a>` : ''}
      <button class="track-notepad" title="Conteúdo" onclick="event.stopPropagation(); openConteudo(${realIndex})"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg></button>
      <button class="track-repos" title="Adicionar a repertórios" onclick="event.stopPropagation(); abrirAddRepos(MUSICA[${realIndex}])">📚</button>
      <button class="track-edit" title="Editar" onclick="event.stopPropagation(); openEdit(MUSICA[${realIndex}])">✎</button>
      <button class="track-remove" title="Remover" onclick="event.stopPropagation(); removeSong(${realIndex})">×</button>
    </div>`;
  }).join('');

}

rebuildFilters();
render();

document.getElementById('sortSelect').addEventListener('change', () => render());

document.getElementById('heroToggle').addEventListener('click', () => {
  document.querySelector('.hero-collapse').classList.toggle('hidden');
});
document.getElementById('btnHeroToggle').addEventListener('click', () => {
  document.querySelector('.hero-body').classList.toggle('hidden');
  document.body.classList.toggle('hero-collapsed');
});

// ---------- tema (claro / verde / escuro) ----------
function applyTheme(theme){
  if(theme === 'light') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  document.querySelectorAll('[data-theme-option]').forEach(b => {
    b.classList.toggle('active', b.dataset.themeOption === theme);
  });
}
applyTheme(getSortPref('theme', 'light'));
document.getElementById('themeSwitch').addEventListener('click', e => {
  const btn = e.target.closest('[data-theme-option]');
  if(!btn) return;
  applyTheme(btn.dataset.themeOption);
  setSortPref('theme', btn.dataset.themeOption);
});

document.getElementById('btnExcel').addEventListener('click', () => {
  const filtered = filters.getFiltered();
  const headers = ['ID','Música','Intérprete','Gênero','Gênero 2','Tipo','Conhecimento','Link','Link Karaoke','Link Cifra 2'];
  const rows = filtered.map(s => [s.id, s.musica, s.interprete||'', s.genero||'', s.genero2||'', s.tipo||'', s.conhecimento||'', s.link||'', s.linkKaraoke||'', s.linkCifra2||'']);
  const csvContent = [headers, ...rows].map(r => r.map(v => '"' + String(v).replace(/"/g,'""') + '"').join(',')).join('\n');
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'repertorio.csv';
  a.click();
  URL.revokeObjectURL(url);
  showToast('Download CSV concluído (' + filtered.length + ' músicas)');
});

document.getElementById('btnXlsx').addEventListener('click', () => {
  const filtered = filters.getFiltered();
  const data = [['ID','Música','Intérprete','Gênero','Gênero 2','Tipo','Conhecimento','Conteúdo','Link','Link Karaoke','Link Cifra 2']];
  filtered.forEach(s => data.push([s.id, s.musica, s.interprete||'', s.genero||'', s.genero2||'', s.tipo||'', s.conhecimento||'', s.conteudo||'', s.link||'', s.linkKaraoke||'', s.linkCifra2||'']));
  const ws = XLSX.utils.aoa_to_sheet(data);
  ws['!cols'] = [{wch:6},{wch:30},{wch:25},{wch:18},{wch:18},{wch:15},{wch:12},{wch:40},{wch:30},{wch:30},{wch:30}];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Repertório');
  XLSX.writeFile(wb, 'repertorio.xlsx');
  showToast('Download Excel concluído (' + filtered.length + ' músicas)');
});

// ---------- import modal ----------
document.getElementById('btnImport').addEventListener('click', () => {
  document.getElementById('importJson').value = '';
  document.getElementById('importOverlay').classList.add('open');
});
document.getElementById('importClose').addEventListener('click', () => document.getElementById('importOverlay').classList.remove('open'));
document.getElementById('importCancel').addEventListener('click', () => document.getElementById('importOverlay').classList.remove('open'));

document.getElementById('importForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const raw = document.getElementById('importJson').value.trim();
  if(!raw) return;
  let data;
  try { data = JSON.parse(raw); } catch(err) { alert('JSON inválido: ' + err.message); return; }
  if(!Array.isArray(data)) data = [data];
  const maxId = MUSICA.reduce((m, s) => Math.max(m, s.id || 0), 0);
  let added = 0;
  data.forEach((item, i) => {
    const musica = (item.musica || '').trim();
    if(!musica) return;
    MUSICA.push({
      id: maxId + i + 1,
      musica: capitalize(musica),
      interprete: item.interprete || null,
      genero: item.genero || null,
      genero2: item.genero2 || null,
      tipo: item.tipo || null,
      conhecimento: item.conhecimento || null,
      conteudo: item.conteudo || '',
      link: item.link || '',
      linkKaraoke: item.linkKaraoke || '',
      linkCifra2: item.linkCifra2 || ''
    });
    added++;
  });
  if(!added) return;
  if(!confirm(`Importar ${added} música(s)?`)) return;
  await saveToFile();
  document.getElementById('importOverlay').classList.remove('open');
  rebuildFilters();
  render();
});

document.getElementById('btnPrint').addEventListener('click', () => {
  const params = new URLSearchParams();
  if(filters.state.genero.size) params.set('genero', [...filters.state.genero].join(','));
  if(filters.state.genero2.size) params.set('genero2', [...filters.state.genero2].join(','));
  if(filters.state.tipo.size) params.set('tipo', [...filters.state.tipo].join(','));
  if(filters.state.interprete) params.set('interprete', filters.state.interprete);
  if(filters.state.repertorio) params.set('repertorio', filters.state.repertorio);
  if(filters.state.search) params.set('q', filters.state.search);
  const qs = params.toString();
  window.open('imprimir.html' + (qs ? '?' + qs : ''), '_blank');
});

// ---------- buscar cifras para as músicas sem conteúdo ----------
// Só preenche "conteudo" vazio; nunca substitui o que já existe.
// Fontes, nesta ordem: Cifra Club -> Banana Cifras -> cifras.com.br.
document.getElementById('btnCifras').addEventListener('click', async () => {
  const btn = document.getElementById('btnCifras');
  if(btn.disabled) return;

  const pendentes = MUSICA.filter(s => !s.conteudo || !s.conteudo.trim());
  if(!pendentes.length){ showToast('Todas as músicas já têm cifra'); return; }

  if(!confirm(`Buscar cifras para ${pendentes.length} música(s) sem conteúdo?\n\n` +
              `Fontes: Cifra Club → Banana Cifras → cifras.com.br\n` +
              `(músicas que já têm conteúdo não serão tocadas)`)) return;

  btn.disabled = true;
  const rotulo = btn.innerHTML;
  let ok = 0, falhas = 0;
  const motivos = [];

  for(let n = 0; n < pendentes.length; n++){
    const s = pendentes[n];
    btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg> ${n + 1}/${pendentes.length}`;
    try{
      const r = await buscarCifraMusica(s.interprete, s.musica);
      // reconfere: em teoria ninguém mexeu, mas a regra é não substituir
      if(!r.erro && r.texto && (!s.conteudo || !s.conteudo.trim())){
        s.conteudo = r.texto;
        ok++;
      } else if(r.erro){
        falhas++;
        motivos.push(s.musica + ': ' + r.erro);
      }
    }catch(e){
      falhas++;
      motivos.push(s.musica + ': ' + e.message);
    }
    // pausa entre músicas para não ser bloqueado
    if(n < pendentes.length - 1) await new Promise(res => setTimeout(res, 800));
  }

  btn.innerHTML = rotulo;
  btn.disabled = false;

  if(ok > 0){
    await saveToFile(true);
    render();
    showToast(`${ok} cifra(s) preenchida(s)` + (falhas ? ` · ${falhas} não encontrada(s)` : ''));
  } else {
    showToast('Nenhuma cifra encontrada' + (falhas ? ` (${falhas} falhas)` : ''));
  }
  if(motivos.length) console.log('[buscar cifras] detalhe das falhas:\n' + motivos.join('\n'));
});

// ---------- repertorios ----------
let activeRepoId = null;

function renderRepoList(){
  const list = document.getElementById('repoList');
  const countEl = document.getElementById('repoSortCount');
  const dirBtn = document.getElementById('repoDirBtn');
  const sortSel = document.getElementById('repoSortSelect');

  sortSel.value = repoSort;
  dirBtn.style.display = repoSort === 'manual' ? 'none' : '';
  dirBtn.textContent = repoSortDir === 'asc' ? '↑' : '↓';
  countEl.textContent = REPERTORIOS.length + ' repertório' + (REPERTORIOS.length !== 1 ? 's' : '');

  if(!REPERTORIOS.length){
    list.innerHTML = '<div class="empty-state"><div class="big">Nenhum repertório</div>Crie um novo repertório para começar.</div>';
    return;
  }

  const sorted = sortRepoList([...REPERTORIOS]);
  list.innerHTML = sorted.map(r => {
    const count = r.musicas.length;
    return `
    <div class="repo-card" data-id="${r.id}">
      <div class="repo-card-name">${r.nome}</div>
      <div class="repo-card-count">${count} música${count !== 1 ? 's' : ''}</div>
      <button class="track-remove repo-edit-btn" title="Renomear" onclick="event.stopPropagation(); renameRepo(${r.id})">✎</button>
      <button class="track-remove" title="Excluir" onclick="event.stopPropagation(); deleteRepo(${r.id})">×</button>
    </div>`;
  }).join('');

  list.querySelectorAll('.repo-card').forEach(el => {
    el.addEventListener('click', () => {
      openRepoDetail(parseInt(el.dataset.id));
    });
  });
}

function deleteRepo(id){
  const idx = REPERTORIOS.findIndex(r => r.id === id);
  if(idx === -1) return;
  if(!confirm('Excluir repertório "' + REPERTORIOS[idx].nome + '"?')) return;
  REPERTORIOS.splice(idx, 1);
  if(filters.state.repertorio === String(id)){
    filters.state.repertorio = '';
    document.getElementById('repertorioSelect').value = '';
    document.getElementById('repertorioSelect').classList.remove('active');
  }
  saveToFile();
  rebuildFilters();
  renderRepoList();
  render();
}

function renameRepo(id){
  const repo = REPERTORIOS.find(r => r.id === id);
  if(!repo) return;
  const novo = prompt('Novo nome do repertório:', repo.nome);
  if(!novo || novo.trim() === '' || novo.trim() === repo.nome) return;
  repo.nome = novo.trim();
  saveToFile();
  rebuildFilters();
  renderRepoList();
}

function openRepoDetail(id){
  activeRepoId = id;
  const repo = REPERTORIOS.find(r => r.id === id);
  if(!repo) return;
  document.getElementById('repoDetailTitle').textContent = repo.nome;
  renderRepoDetailSongs(repo);
  document.getElementById('repoDetailOverlay').classList.add('open');
}

function renderRepoDetailSongs(repo){
  const list = document.getElementById('repoDetailList');
  const countEl = document.getElementById('repoSongSortCount');
  const dirBtn = document.getElementById('repoSongDirBtn');
  const sortSel = document.getElementById('repoSongSortSelect');

  sortSel.value = repoSongSort;
  dirBtn.style.display = repoSongSort === 'manual' ? 'none' : '';

  if(!repo.musicas.length){
    countEl.textContent = '0 músicas';
    dirBtn.style.display = 'none';
    list.innerHTML = '<div class="empty-state" style="padding:30px;"><div class="big">Vazio</div>Adicione músicas a este repertório.</div>';
    return;
  }

  let songs = repo.musicas.map(id => MUSICA.find(s => s.id === id)).filter(Boolean);
  songs = sortRepoSongs([...songs]);

  countEl.textContent = songs.length + ' música' + (songs.length !== 1 ? 's' : '');
  dirBtn.textContent = repoSongSortDir === 'asc' ? '↑' : '↓';

  list.innerHTML = songs.map((s, i) => `
    <div class="repo-song">
      <div class="repo-song-num">${String(i+1).padStart(2,'0')}</div>
      <div class="repo-song-main">
        <div class="repo-song-title">${s.musica}</div>
        <div class="repo-song-artist">${s.interprete || '—'}</div>
      </div>
      ${repoSongSort === 'manual' ? `
      <span class="repo-song-move">
        <button class="repo-move-btn" title="Mover para cima" ${i === 0 ? 'disabled' : ''} onclick="event.stopPropagation(); moveRepoSong(${repo.id}, ${s.id}, -1)">↑</button>
        <button class="repo-move-btn" title="Mover para baixo" ${i === songs.length-1 ? 'disabled' : ''} onclick="event.stopPropagation(); moveRepoSong(${repo.id}, ${s.id}, 1)">↓</button>
      </span>` : ''}
      <button class="track-remove" title="Remover do repertório" onclick="event.stopPropagation(); removeSongFromRepo(${repo.id}, ${s.id})">×</button>
    </div>`).join('');
}

function removeSongFromRepo(repoId, songId){
  if(!confirm('Remover música do repertório?')) return;
  const repo = REPERTORIOS.find(r => r.id === repoId);
  if(!repo) return;
  repo.musicas = repo.musicas.filter(id => id !== songId);
  saveToFile(true);
  rebuildFilters();
  renderRepoDetailSongs(repo);
  renderRepoList();
  render();
}

function moveRepoSong(repoId, songId, delta){
  const repo = REPERTORIOS.find(r => r.id === repoId);
  if(!repo) return;
  const idx = repo.musicas.indexOf(songId);
  const target = idx + delta;
  if(idx === -1 || target < 0 || target >= repo.musicas.length) return;
  repo.musicas.splice(idx, 1);
  repo.musicas.splice(target, 0, songId);
  saveToFile(true);
  rebuildFilters();
  renderRepoDetailSongs(repo);
}

function closeRepoDetail(){
  document.getElementById('repoDetailOverlay').classList.remove('open');
  activeRepoId = null;
}

document.getElementById('repoDetailClose').addEventListener('click', closeRepoDetail);


document.getElementById('repoDeleteBtn').addEventListener('click', () => {
  if(!activeRepoId) return;
  deleteRepo(activeRepoId);
  closeRepoDetail();
});

// new repo modal
document.getElementById('repoNewBtn').addEventListener('click', () => {
  document.getElementById('repoNewName').value = '';
  document.getElementById('repoNewOverlay').classList.add('open');
});
document.getElementById('repoNewClose').addEventListener('click', () => document.getElementById('repoNewOverlay').classList.remove('open'));
document.getElementById('repoNewCancel').addEventListener('click', () => document.getElementById('repoNewOverlay').classList.remove('open'));


document.getElementById('repoNewForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const nome = document.getElementById('repoNewName').value.trim();
  if(!nome) return;
  if(!confirm('Criar repertório "' + nome + '"?')) return;
  const maxId = REPERTORIOS.reduce((m, r) => Math.max(m, r.id || 0), 0);
  REPERTORIOS.push({ id: maxId + 1, nome, musicas: [] });
  await saveToFile();
  document.getElementById('repoNewOverlay').classList.remove('open');
  rebuildFilters();
  renderRepoList();
});

// song picker
const pickerFilters = new SongFilters({ onFilter: renderRepoSongPickerFiltered });

document.getElementById('repoAddSongBtn').addEventListener('click', () => {
  document.getElementById('repoSongSearch').value = '';
  pickerFilters.clearAll();
  rebuildPickerFilters();
  renderRepoSongPickerFiltered();
  document.getElementById('repoSongPickerOverlay').classList.add('open');
});
document.getElementById('repoSongPickerClose').addEventListener('click', () => document.getElementById('repoSongPickerOverlay').classList.remove('open'));


document.getElementById('repoSongSearch').addEventListener('input', (e) => {
  pickerFilters.state.search = e.target.value.trim().toLowerCase();
  renderRepoSongPickerFiltered();
});

document.getElementById('pickerInterpreteSelect').addEventListener('change', (e) => {
  pickerFilters.state.interprete = e.target.value;
  document.getElementById('pickerInterpreteSelect').classList.toggle('active', !!pickerFilters.state.interprete);
  renderRepoSongPickerFiltered();
});

document.getElementById('pickerKaraokeFilter').addEventListener('change', (e) => {
  pickerFilters.state.karaoke = e.target.checked;
  renderRepoSongPickerFiltered();
});

function rebuildPickerFilters(){
  pickerFilters.rebuild({
    chipsGenero: document.getElementById('pickerChipsGenero'),
    chipsGenero2: document.getElementById('pickerChipsGenero2'),
    chipsTipo: document.getElementById('pickerChipsTipo'),
    chipsConhecimento: document.getElementById('pickerChipsConhecimento'),
    interpreteSelect: document.getElementById('pickerInterpreteSelect')
  });
}

function renderRepoSongPickerFiltered(){
  const repo = REPERTORIOS.find(r => r.id === activeRepoId);
  if(!repo) return;
  const existing = new Set(repo.musicas);
  let songs = MUSICA.filter(s => !existing.has(s.id));
  songs = songs.filter(s => pickerFilters.matches(s));
  songs.sort((a,b) => a.musica.localeCompare(b.musica, 'pt-BR'));
  const list = document.getElementById('repoSongPickerList');
  if(!songs.length){
    list.innerHTML = '<div class="empty-state" style="padding:20px;">Nenhuma música encontrada.</div>';
    return;
  }
  list.innerHTML = songs.map(s => `
    <div class="repo-pick-song" onclick="addSongToRepo(${repo.id}, ${s.id})">
      <div class="repo-song-title">${s.musica}</div>
      <div class="repo-song-artist">${s.interprete || '—'}</div>
    </div>`).join('');
}

async function addSongToRepo(repoId, songId){
  const repo = REPERTORIOS.find(r => r.id === repoId);
  if(!repo) return;
  if(repo.musicas.includes(songId)) return;
  repo.musicas.push(songId);
  await saveToFile(true);
  rebuildFilters();
  renderRepoDetailSongs(repo);
  renderRepoList();
  render();
  renderRepoSongPickerFiltered();
}

// ---------- adicionar a música em VÁRIOS repertórios ----------
let addReposSong = null;
const SORT_ADD_REPOS_KEY = 'add_repos_sort';
let addReposSort = getSortPref(SORT_ADD_REPOS_KEY, 'crescente');

function escHtmlRepos(s){
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Extrai uma data do nome do repertório (ex.: "ensaio 12-09-26", "07-11-26",
// "reuniao de palestra 10-26", "Ensaio 06-09"). Sem data => null (vai p/ o fim).
function dataDoNomeRepertorio(nome){
  const m = String(nome || '').match(/(\d{1,2})[-\/](\d{1,2})(?:[-\/](\d{2,4}))?/);
  if(!m) return null;
  const a = parseInt(m[1], 10), b = parseInt(m[2], 10);
  let ano = m[3] ? parseInt(m[3], 10) : null;
  if(ano !== null){
    if(ano < 100) ano += 2000;
    if(a <= 31 && b <= 12) return new Date(ano, b - 1, a).getTime();   // dia-mês-ano
    if(b <= 31 && a <= 12) return new Date(ano, a - 1, b).getTime();   // mês-dia-ano
    return null;
  }
  if(a <= 31 && b <= 12) return new Date(new Date().getFullYear(), b - 1, a).getTime(); // dia-mês
  if(a <= 12) return new Date(2000 + b, a - 1, 1).getTime();                              // mês-ano
  return null;
}

function ordenarRepsParaPick(lista, modo){
  const arr = [...lista];
  if(modo === 'crescente') arr.sort((x, y) => x.id - y.id);
  else if(modo === 'decrescente') arr.sort((x, y) => y.id - x.id);
  else if(modo === 'alfabeto') arr.sort((x, y) => (x.nome || '').localeCompare(y.nome || '', 'pt-BR'));
  else if(modo === 'data'){
    arr.sort((x, y) => {
      const dx = dataDoNomeRepertorio(x.nome), dy = dataDoNomeRepertorio(y.nome);
      if(dx != null && dy != null) return dx - dy;
      if(dx != null) return -1;   // com data fica na frente
      if(dy != null) return 1;
      return x.id - y.id;         // sem data: ordem de criação, no fim
    });
  }
  return arr;
}

function abrirAddRepos(song){
  if(!song) return;
  addReposSong = song;
  document.getElementById('addReposMusica').textContent =
    song.musica + (song.interprete ? ' — ' + song.interprete : '');
  document.getElementById('addReposSort').value = addReposSort;
  renderAddReposList();
  document.getElementById('addReposOverlay').classList.add('open');
}

function fecharAddRepos(){
  document.getElementById('addReposOverlay').classList.remove('open');
  addReposSong = null;
}

function renderAddReposList(){
  const list = document.getElementById('addReposList');
  if(!addReposSong){ list.innerHTML = ''; return; }
  const atuais = new Set(REPERTORIOS.filter(r => (r.musicas || []).includes(addReposSong.id)).map(r => r.id));
  const ordenados = ordenarRepsParaPick(REPERTORIOS, addReposSort);
  if(!ordenados.length){
    list.innerHTML = '<div class="empty-state" style="padding:16px;">Nenhum repertório criado ainda.</div>';
    atualizarAddReposCount();
    return;
  }
  list.innerHTML = ordenados.map(r => `
    <label class="add-repos-item">
      <input type="checkbox" data-repo="${r.id}" ${atuais.has(r.id) ? 'checked' : ''}>
      <span class="add-repos-nome">${escHtmlRepos(r.nome)}</span>
      <span class="add-repos-qtd">${(r.musicas || []).length} música(s)</span>
    </label>`).join('');
  atualizarAddReposCount();
}

function atualizarAddReposCount(){
  const n = document.querySelectorAll('#addReposList input[type=checkbox]:checked').length;
  document.getElementById('addReposCount').textContent = n + ' selecionado(s)';
}

async function salvarAddRepos(){
  if(!addReposSong) return;
  const song = addReposSong;
  let add = 0, rem = 0;
  document.querySelectorAll('#addReposList input[type=checkbox]').forEach(cb => {
    const repo = REPERTORIOS.find(r => r.id === parseInt(cb.dataset.repo, 10));
    if(!repo) return;
    const tem = (repo.musicas || []).includes(song.id);
    if(cb.checked && !tem){ repo.musicas.push(song.id); add++; }
    else if(!cb.checked && tem){ repo.musicas = repo.musicas.filter(x => x !== song.id); rem++; }
  });
  fecharAddRepos();
  if(add || rem){
    await saveToFile(true);
    rebuildFilters();
    renderRepoList();
    render();
    if(typeof activeRepoId !== 'undefined' && activeRepoId != null){
      const r = REPERTORIOS.find(x => x.id === activeRepoId);
      if(r) renderRepoDetailSongs(r);
    }
    const msg = document.getElementById('addMsg');
    if(msg){
      msg.textContent = (add && rem)
        ? `"${song.musica}": ${add} repertório(s) incluído(s) e ${rem} removido(s).`
        : add
          ? `"${song.musica}" adicionada a ${add} repertório(s).`
          : `"${song.musica}" removida de ${rem} repertório(s).`;
      msg.classList.add('show');
      setTimeout(() => msg.classList.remove('show'), 3200);
    }
  }
}

document.getElementById('addReposClose').addEventListener('click', fecharAddRepos);
document.getElementById('addReposCancel').addEventListener('click', fecharAddRepos);
document.getElementById('addReposSave').addEventListener('click', salvarAddRepos);
document.getElementById('addReposSort').addEventListener('change', (e) => {
  addReposSort = e.target.value;
  setSortPref(SORT_ADD_REPOS_KEY, addReposSort);
  renderAddReposList();
});
document.getElementById('addReposList').addEventListener('change', atualizarAddReposCount);

// botão "Adicionar a repertórios" dentro do modal de Conteúdo (a cifra)
document.getElementById('conteudoAddRepos').addEventListener('click', () => {
  if(conteudoSong) abrirAddRepos(conteudoSong);
});

function showToast(msg){
  let t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 400);
  }, 3000);
}

// ---------- sort listeners ----------
document.getElementById('repoSortSelect').addEventListener('change', (e) => {
  repoSort = e.target.value;
  setSortPref(SORT_REPO_KEY, repoSort);
  renderRepoList();
});
document.getElementById('repoDirBtn').addEventListener('click', toggleRepoDir);

document.getElementById('repoSongSortSelect').addEventListener('change', (e) => {
  repoSongSort = e.target.value;
  setSortPref(SORT_REPO_SONG_KEY, repoSongSort);
  if(activeRepoId){
    const repo = REPERTORIOS.find(r => r.id === activeRepoId);
    if(repo) renderRepoDetailSongs(repo);
  }
});
document.getElementById('repoSongDirBtn').addEventListener('click', toggleRepoSongDir);
