const STORAGE_KEY = 'repertorio_musica_v1';

// Grava o conjunto atual no localStorage carimbando quando foi salvo.
//   persistToStorage()      -> usa a hora atual
//   persistToStorage(ts)    -> usa o ts informado
//   persistToStorage(null)  -> não grava carimbo (compatível com dados antigos)
function persistToStorage(savedAt){
  try{
    const payload = { MUSICA, REPERTORIOS };
    const ts = (savedAt === null) ? 0
             : (typeof savedAt === 'number' && savedAt > 0) ? savedAt
             : Date.now();
    if(ts > 0) payload.savedAt = ts;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }catch(e){}
}

// Carimbo do último salvamento registrado no data.js (const SAVED_AT).
// Arquivos antigos não têm a constante -> 0.
function fileSavedAt(){
  return (typeof SAVED_AT === 'number' && SAVED_AT > 0) ? SAVED_AT : 0;
}

function storageSavedAt(value){
  return (typeof value === 'number' && value > 0) ? value : 0;
}

// Decide qual das duas fontes vale: 'arquivo' (data.js) ou 'localStorage'.
// Quem tem carimbo é mais novo que quem não tem (o código novo grava os dois
// juntos, então falta de carimbo = dado antigo ou gravação que falhou).
// Com os dois carimbos, vale o mais recente. Sem nenhum — dados antigos —
// vale o conjunto com mais repertórios, com o arquivo como padrão em empate.
function fonteQueVale(lsAt, faAt, lsN, faN){
  if(lsAt > 0 && faAt > 0) return faAt >= lsAt ? 'arquivo' : 'localStorage';
  if(faAt > 0) return 'arquivo';
  if(lsAt > 0) return 'localStorage';
  return faN >= lsN ? 'arquivo' : 'localStorage';
}

function loadFromStorage(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return;
    const data = JSON.parse(raw);
    if(!Array.isArray(data.MUSICA) && !Array.isArray(data.REPERTORIOS)) return;

    const lsAt = storageSavedAt(data.savedAt);
    const faAt = fileSavedAt();
    const lsN = Array.isArray(data.REPERTORIOS) ? data.REPERTORIOS.length : 0;
    const faN = Array.isArray(REPERTORIOS) ? REPERTORIOS.length : 0;
    const igual = (lsAt === faAt) && (lsN === faN);

    if(fonteQueVale(lsAt, faAt, lsN, faN) === 'arquivo'){
      // data.js vale: mantém o que veio do arquivo e cura o localStorage.
      if(!igual) persistToStorage(faAt > 0 ? faAt : null);
      return;
    }

    // localStorage vale: aplica e regrava o data.js em silêncio.
    if(Array.isArray(data.MUSICA)) MUSICA.splice(0, MUSICA.length, ...data.MUSICA);
    if(Array.isArray(data.REPERTORIOS)) REPERTORIOS.splice(0, REPERTORIOS.length, ...data.REPERTORIOS);
    if(!igual) saveToFile(true);
  }catch(e){}
}

async function saveToFile(silent){
  // Um único carimbo para as duas fontes: localStorage e data.js ficam idênticos.
  const ts = Date.now();
  persistToStorage(ts);
  const content = generateDataJS(ts);
  let saved = false;
  let errors = [];
  try{
    if(window.chrome && window.chrome.webview){
      window.chrome.webview.postMessage(JSON.stringify({action:'saveFile', file:'data.js', content:content}));
      saved = true;
    }
  }catch(e){ errors.push('bridge: ' + e.message); }
  try{
    const resp = await fetch('/save', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ file:'data.js', content })
    });
    if(resp.ok) saved = true;
    else errors.push('fetch status: ' + resp.status);
  }catch(e){ errors.push('fetch: ' + e.message); }
  if(!silent){
    if(saved) alert('Salvo com sucesso!');
    else alert('ERRO ao salvar:\n' + errors.join('\n'));
  }
}

loadFromStorage();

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
  return `https://www.cifraclub.com.br/${i}/${m}/imprimir.html#columns=true&footerChords=false&tabs=false&font=11`;
}

function cifra2Url(interprete, musica){
  const i = slugCifra(interprete);
  const m = slugCifra(musica);
  const inicial = i.charAt(0);
  return `https://www.bananacifras.com/simplificada/${inicial}/${i}/${m}`;
}

function normalize(s){
  return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
}

function knowClass(c){
  if(!c) return 'know-none';
  const v = c.toLowerCase();
  if(v.includes('mem')) return 'know-memoria';
  if(v.includes('cifra')) return 'know-cifra';
  return 'know-none';
}

// Gera o conteúdo do data.js. O carimbo SAVED_AT é o mesmo usado no
// localStorage, o que permite decidir qual das duas fontes está mais recente.
function generateDataJS(ts){
  const savedAt = (typeof ts === 'number' && ts > 0) ? ts : Date.now();
  const lines = [`const SAVED_AT = ${savedAt};`, 'const MUSICA ='];
  lines.push('[');
  MUSICA.forEach((s, i) => {
    const comma = i < MUSICA.length - 1 ? ',' : '';
    lines.push('   {');
    lines.push(`      "id":${s.id},`);
    lines.push(`      "musica":${JSON.stringify(s.musica)},`);
    lines.push(`      "genero":${JSON.stringify(s.genero)},`);
    lines.push(`      "genero2":${JSON.stringify(s.genero2)},`);
    lines.push(`      "tipo":${JSON.stringify(s.tipo)},`);
    lines.push(`      "conhecimento":${JSON.stringify(s.conhecimento)},`);
    lines.push(`      "interprete":${JSON.stringify(s.interprete)},`);
    lines.push(`      "conteudo":${JSON.stringify(s.conteudo)},`);
    lines.push(`      "link":${JSON.stringify(s.link || '')},`);
    lines.push(`      "linkKaraoke":${JSON.stringify(s.linkKaraoke || '')},`);
    lines.push(`      "linkCifra2":${JSON.stringify(s.linkCifra2 || '')}`);
    lines.push(`   }${comma}`);
  });
  lines.push('];');
  lines.push('');
  lines.push('const REPERTORIOS =');
  lines.push('[');
  REPERTORIOS.forEach((r, i) => {
    const comma = i < REPERTORIOS.length - 1 ? ',' : '';
    lines.push('   {');
    lines.push(`      "id":${r.id},`);
    lines.push(`      "nome":${JSON.stringify(r.nome)},`);
    lines.push(`      "musicas":${JSON.stringify(r.musicas)},`);
    lines.push(`      "link":${JSON.stringify(r.link || '')}`);
    lines.push(`   }${comma}`);
  });
  lines.push('];');
  return lines.join('\n');
}

// ========== SongFilters ==========
class SongFilters {
  constructor(options = {}){
    this.data = options.data || MUSICA;
    this.repertorios = options.repertorios || REPERTORIOS;
    this.onFilter = options.onFilter || (() => {});

    this.state = {
      search: '',
      genero: new Set(),
      genero2: new Set(),
      tipo: new Set(),
      conhecimento: new Set(),
      interprete: '',
      repertorio: '',
      karaoke: false
    };

    this.palette = ['#16322D','#9A3B3B','#3E6B5C','#B0722F','#4A5A8C','#7A4A6E','#2E6E6B','#8C5A2E','#5C4A8C','#6B7A2E','#8C2E4A'];
  }

  uniqueSorted(key){
    const values = this.data.map(d => d[key]);
    const filled = values.filter(Boolean).sort((a,b)=>a.localeCompare(b,'pt-BR'));
    const hasNull = values.some(v => !v);
    if(hasNull) filled.push('(vazio)');
    return [...new Set(filled)];
  }

  colorFor(name, list){
    const idx = list.indexOf(name);
    return this.palette[idx % this.palette.length];
  }

  buildChips(container, list, key){
    container.innerHTML = '';
    list.forEach(name => {
      const btn = document.createElement('button');
      btn.className = 'chip' + (key === 'tipo' ? ' tipo' : '');
      btn.type = 'button';
      btn.style.setProperty('--chip-color', this.colorFor(name, list));
      if(this.state[key].has(name)) btn.classList.add('active');
      btn.innerHTML = `<span class="dot"></span>${name}`;
      btn.addEventListener('click', () => {
        if(this.state[key].has(name)) this.state[key].delete(name);
        else this.state[key].add(name);
        btn.classList.toggle('active');
        this.onFilter();
      });
      container.appendChild(btn);
    });
  }

  buildSelect(select, list, placeholder, selected){
    const prev = selected !== undefined ? selected : select.value;
    select.innerHTML = `<option value="">${placeholder}</option>`;
    list.forEach(item => {
      const opt = document.createElement('option');
      if(typeof item === 'string'){
        opt.value = item;
        opt.textContent = item;
      } else {
        opt.value = item.value;
        opt.textContent = item.label;
      }
      select.appendChild(opt);
    });
    select.value = prev;
  }

  rebuild(cfg){
    const generos = this.uniqueSorted('genero');
    const generos2 = this.uniqueSorted('genero2');
    const tipos = this.uniqueSorted('tipo');
    const interpretes = this.uniqueSorted('interprete');
    const conhecimentos = this.uniqueSorted('conhecimento');

    if(cfg.chipsGenero) this.buildChips(cfg.chipsGenero, generos, 'genero');
    if(cfg.chipsGenero2) this.buildChips(cfg.chipsGenero2, generos2, 'genero2');
    if(cfg.chipsTipo) this.buildChips(cfg.chipsTipo, tipos, 'tipo');
    if(cfg.chipsConhecimento) this.buildChips(cfg.chipsConhecimento, conhecimentos, 'conhecimento');

    if(cfg.interpreteSelect){
      this.buildSelect(cfg.interpreteSelect, interpretes, cfg.interpretePlaceholder || 'Todos os intérpretes', this.state.interprete);
      cfg.interpreteSelect.classList.toggle('active', !!this.state.interprete);
    }

    if(cfg.repertorioSelect){
      const repoItems = this.repertorios.map(r => ({ value: r.id, label: r.nome + ' (' + r.musicas.length + ')' }));
      this.buildSelect(cfg.repertorioSelect, repoItems, cfg.repertorioPlaceholder || 'Todos os repertórios', this.state.repertorio);
      cfg.repertorioSelect.classList.toggle('active', !!this.state.repertorio);
    }

    if(cfg.datalists){
      if(cfg.datalists.genero) cfg.datalists.genero.innerHTML = generos.map(g => `<option value="${g}">`).join('');
      if(cfg.datalists.genero2) cfg.datalists.genero2.innerHTML = generos2.map(g => `<option value="${g}">`).join('');
      if(cfg.datalists.tipo) cfg.datalists.tipo.innerHTML = tipos.map(t => `<option value="${t}">`).join('');
      if(cfg.datalists.interprete) cfg.datalists.interprete.innerHTML = interpretes.map(i => `<option value="${i}">`).join('');
    }

    return { generos, generos2, tipos, interpretes };
  }

  matches(d){
    if(this.state.genero.size){
      const match = this.state.genero.has(d.genero) || (this.state.genero.has('(vazio)') && !d.genero);
      if(!match) return false;
    }
    if(this.state.genero2.size){
      const match = this.state.genero2.has(d.genero2) || (this.state.genero2.has('(vazio)') && !d.genero2);
      if(!match) return false;
    }
    if(this.state.tipo.size){
      const match = this.state.tipo.has(d.tipo) || (this.state.tipo.has('(vazio)') && !d.tipo);
      if(!match) return false;
    }
    if(this.state.conhecimento.size){
      const match = this.state.conhecimento.has(d.conhecimento) || (this.state.conhecimento.has('(vazio)') && !d.conhecimento);
      if(!match) return false;
    }
    if(this.state.interprete && d.interprete !== this.state.interprete) return false;
    if(this.state.karaoke && !d.linkKaraoke) return false;
    if(this.state.repertorio){
      const repo = this.repertorios.find(r => r.id === parseInt(this.state.repertorio));
      if(repo && !repo.musicas.includes(d.id)) return false;
    }
    if(this.state.search){
      const q = normalize(this.state.search);
      const hay = normalize(d.musica + ' ' + (d.interprete||''));
      if(!hay.includes(q)) return false;
    }
    return true;
  }

  getFiltered(){
    const filtered = this.data.filter(d => this.matches(d));
    // Com repertório selecionado, a lista segue a ordem do repertório (a mesma
    // do detalhe, "Ordem do repertório"); sem repertório, ordem alfabética.
    if(this.state.repertorio){
      const repo = this.repertorios.find(r => r.id === parseInt(this.state.repertorio, 10));
      if(repo){
        const pos = new Map();
        repo.musicas.forEach((id, i) => { if(!pos.has(id)) pos.set(id, i); });
        return filtered.sort((a, b) => {
          const ia = pos.has(a.id) ? pos.get(a.id) : Number.MAX_SAFE_INTEGER;
          const ib = pos.has(b.id) ? pos.get(b.id) : Number.MAX_SAFE_INTEGER;
          return ia - ib || (a.musica || '').localeCompare(b.musica || '', 'pt-BR');
        });
      }
    }
    return filtered.sort((a,b)=>a.musica.localeCompare(b.musica,'pt-BR'));
  }

  setClear(key){
    if(key === 'interprete'){
      this.state.interprete = '';
    } else if(key === 'repertorio'){
      this.state.repertorio = '';
    } else if(this.state[key] instanceof Set){
      this.state[key].clear();
    }
  }

  clearAll(){
    this.state.search = '';
    this.state.genero.clear();
    this.state.genero2.clear();
    this.state.tipo.clear();
    this.state.conhecimento.clear();
    this.state.interprete = '';
    this.state.repertorio = '';
    this.state.karaoke = false;
  }
}

const PALETTE_GENERO = ['#16322D','#9A3B3B','#3E6B5C','#B0722F','#4A5A8C','#7A4A6E','#2E6E6B','#8C5A2E','#5C4A8C','#6B7A2E','#8C2E4A'];
