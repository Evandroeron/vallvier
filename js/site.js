(function () {
  const clube = window.CLUBE;

  document.querySelectorAll("[data-nome]").forEach((el) => (el.textContent = clube.nome));
  document.title = clube.nome;

  // Conteúdo editado no painel. Se o banco não responder, vale o que está em config.js.
  async function ler(consulta) {
    const r = await fetch(`${clube.banco.url}/rest/v1/${consulta}`, {
      headers: { apikey: clube.banco.chave },
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) throw new Error(`Banco respondeu ${r.status}`);
    return r.json();
  }

  async function carregar() {
    const [[config], patrocinadores, modalidades, agenda] = await Promise.all([
      ler("configuracoes?select=*"),
      ler("patrocinadores?select=*&order=ordem,id"),
      ler("modalidades?select=*,pessoas(*),patrocinador_modalidades(patrocinador_id)&order=ordem,id&pessoas.order=ordem,id"),
      ler("eventos?select=*,modalidades(nome)&order=inicio,id&limit=6"),
    ]);
    clube.avisos = config.avisos;
    clube.whatsapp = config.whatsapp;
    clube.redes = {
      Instagram: config.instagram,
      Facebook: config.facebook,
      YouTube: config.youtube,
      TikTok: config.tiktok,
    };
    clube.parceiros = {
      master: patrocinadores.filter((p) => p.nivel === "master"),
      oficiais: patrocinadores.filter((p) => p.nivel === "oficial"),
      apoiadores: patrocinadores.filter((p) => p.nivel === "apoiador"),
    };
    montarModalidades(modalidades, patrocinadores);
    clube.agenda = agenda;
    montarAgenda();
    setInterval(montarAgenda, 30000);
  }

  function novo(tag, classe, texto) {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (texto) el.textContent = texto;
    return el;
  }

  function montarModalidades(modalidades, patrocinadores) {
    const secao = document.querySelector(".modalidades");
    const nomes = secao.querySelector(".esportes");
    const painel = secao.querySelector(".esporte");

    function mostrarModalidade(m) {
      const texto = novo("div", "esporte-texto");
      const participar = novo("a", "botao", "Quero participar");
      participar.href = "#contato";
      participar.dataset.assunto = "Quero participar de uma modalidade";
      participar.dataset.mensagem = `Tenho interesse em ${m.nome}.`;
      texto.append(novo("h3", "", m.nome), novo("p", "", m.descricao), participar);

      const lado = novo("div");
      const equipe = novo("ul", "equipe");
      m.pessoas.forEach((p) => {
        const li = novo("li");
        if (p.foto) {
          const foto = novo("img");
          foto.src = p.foto;
          foto.alt = "";
          li.append(foto);
        } else {
          const iniciais = p.nome.trim().split(/\s+/).map((n) => n[0]);
          li.append(novo("span", "iniciais", iniciais[0] + (iniciais.length > 1 ? iniciais.at(-1) : "")));
          li.lastChild.setAttribute("aria-hidden", "true");
        }
        const dados = novo("div");
        dados.append(novo("strong", "", p.nome), novo("span", "", p.funcao));
        if (p.detalhe) dados.append(novo("span", "", p.detalhe));
        li.append(dados);
        equipe.append(li);
      });
      if (m.pessoas.length) lado.append(equipe);
      else lado.append(novo("p", "equipe-vazia", "Esta equipe está sendo formada. Você pode ser um dos primeiros."));

      const ids = m.patrocinador_modalidades.map((v) => v.patrocinador_id);
      const apoio = patrocinadores.filter((p) => ids.includes(p.id));
      if (apoio.length) {
        lado.append(novo("h4", "", "Patrocinadores da modalidade"));
        const logos = novo("ul", "apoio");
        apoio.forEach((p) => logos.append(criarItem("patrocinador", p)));
        lado.append(logos);
      }
      painel.replaceChildren(texto, lado);
    }

    modalidades.forEach((m) => {
      const botao = novo("button", "", m.nome);
      botao.type = "button";
      botao.setAttribute("aria-pressed", "false");
      botao.addEventListener("click", () => {
        nomes.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === botao)));
        mostrarModalidade(m);
      });
      const li = novo("li");
      li.append(botao);
      nomes.append(li);
    });
    nomes.querySelector("button")?.click();
    secao.hidden = !modalidades.length;
  }

  // Banner de jogos e eventos. O banco só entrega o que ainda não terminou.
  const FUSO = "America/Sao_Paulo";
  const formatar = (data, opcoes) => new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, ...opcoes }).format(data);
  const dia = (data) => Date.parse(new Intl.DateTimeFormat("sv-SE", { timeZone: FUSO }).format(data));

  function quando(e) {
    if (e.situacao === "cancelado") return "Cancelado";
    if (e.situacao === "adiado") return "Adiado, nova data em breve";
    if (Date.now() >= Date.parse(e.inicio)) return "Acontecendo agora";
    const falta = Math.round((dia(new Date(e.inicio)) - dia(new Date())) / 864e5);
    return falta === 0 ? "É hoje" : falta === 1 ? "É amanhã" : `Faltam ${falta} dias`;
  }
  const nomeEvento = (e) =>
    e.tipo === "evento" ? e.titulo : e.em_casa ? `${clube.nome} x ${e.adversario}` : `${e.adversario} x ${clube.nome}`;

  function dataEvento(e) {
    const d = new Date(e.inicio);
    const hora = novo("time", "agenda-data");
    hora.dateTime = e.inicio;
    hora.append(
      novo("strong", "", `${formatar(d, { day: "numeric" })} ${formatar(d, { month: "short" }).replace(".", "")}`),
      novo("span", "", `${formatar(d, { weekday: "long" })}, ${formatar(d, { hour: "2-digit", minute: "2-digit" })}`));
    if (e.situacao === "adiado") hora.classList.add("riscada");
    return hora;
  }

  function time(nome, imagem) {
    const t = novo("div", "time");
    if (imagem) {
      const img = novo("img");
      img.src = imagem;
      img.alt = "";
      t.append(img);
    }
    t.append(novo("span", "", nome));
    return t;
  }

  function destaque(e) {
    const caixa = novo("div", "agenda-destaque");
    const centro = novo("div", "agenda-centro");
    const titulo = novo("h3");
    if (e.tipo === "jogo") {
      titulo.className = "confronto";
      const times = [time(clube.nome, "img/escudo-900.webp"), time(e.adversario, e.imagem)];
      if (!e.em_casa) times.reverse();
      titulo.append(times[0], novo("span", "versus", "x"), times[1]);
    } else titulo.textContent = e.titulo;
    centro.append(titulo);
    const sobre = [e.modalidades?.nome, e.descricao].filter(Boolean).join(". ");
    if (sobre) centro.append(novo("p", "", sobre));

    const lado = novo("div", "agenda-lado");
    lado.append(dataEvento(e));
    if (e.local) lado.append(novo("p", "", e.local));
    const botoes = novo("div", "acoes");
    const botao = (classe, texto, href) => {
      const a = novo("a", classe, texto);
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener";
      botoes.append(a);
    };
    if (e.link && e.situacao !== "cancelado") botao("botao", e.link_texto || "Saiba mais", e.link);
    if (e.local && e.situacao === "confirmado") botao("link", "Como chegar", `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.local)}`);
    if (botoes.children.length) lado.append(botoes);

    caixa.append(lado, centro);
    if (e.tipo === "evento" && e.imagem) {
      const cartaz = novo("img", "cartaz");
      cartaz.src = e.imagem;
      cartaz.alt = "";
      caixa.append(cartaz);
      caixa.classList.add("com-cartaz");
    }
    return caixa;
  }

  let agendaNaTela = "";
  function montarAgenda() {
    const eventos = (clube.agenda ?? []).filter((e) => Date.parse(e.fim) > Date.now());
    // Só refaz quando algo mudou, para não atrapalhar quem está usando os links
    const agora = JSON.stringify(eventos.map((e) => [e.id, quando(e)]));
    if (agora === agendaNaTela) return;
    agendaNaTela = agora;
    const secao = document.querySelector(".agenda");
    secao.hidden = !eventos.length;
    document.querySelector(".nav-agenda").hidden = !eventos.length;
    if (!eventos.length) return;

    const [primeiro, ...outros] = eventos;
    const cabeca = novo("div", "agenda-cabeca");
    cabeca.append(
      novo("h2", "", primeiro.tipo === "jogo" ? "Próximo jogo" : "Próximo evento"),
      novo("p", `agenda-quando ${primeiro.situacao}`, quando(primeiro)));
    if (quando(primeiro) === "Acontecendo agora") cabeca.firstChild.textContent = primeiro.tipo === "jogo" ? "Tem jogo" : "Tem evento";
    secao.replaceChildren(cabeca, destaque(primeiro));

    if (outros.length) {
      const lista = novo("ul", "agenda-lista");
      outros.forEach((e) => {
        const li = novo("li");
        const nome = novo("div");
        const detalhes = [e.modalidades?.nome, e.local].filter(Boolean).join(", ");
        nome.append(novo("strong", "", nomeEvento(e)), novo("span", "", detalhes));
        li.append(dataEvento(e), nome);
        if (e.link && e.situacao !== "cancelado") {
          const a = novo("a", "", e.link_texto || "Saiba mais");
          a.href = e.link;
          a.target = "_blank";
          a.rel = "noopener";
          li.append(a);
        } else li.append(novo("span", "", quando(e)));
        if (e.situacao !== "confirmado") li.lastChild.replaceWith(novo("strong", "", quando(e)));
        lista.append(li);
      });
      secao.append(novo("h3", "agenda-depois", "Depois"), lista);
    }
  }

  // Barras rolantes: avisos e patrocinadores, preenchidos em config.js
  function criarItem(tipo, dado) {
    const li = document.createElement("li");
    if (tipo === "avisos") {
      li.textContent = dado;
      return li;
    }
    const caixa = document.createElement(dado.site ? "a" : "div");
    if (dado.site) {
      caixa.href = dado.site;
      caixa.target = "_blank";
      caixa.rel = "noopener";
    }
    const logo = document.createElement("img");
    logo.src = dado.logo;
    logo.alt = dado.nome;
    caixa.append(logo);
    li.append(caixa);
    return li;
  }

  const TITULOS = {
    master: ["Patrocinador master", "Patrocinadores master"],
    oficiais: ["Patrocinador oficial", "Patrocinadores oficiais"],
    apoiadores: ["Apoiador", "Apoiadores"],
  };
  const montarBarras = () => document.querySelectorAll(".corre").forEach((barra) => {
    const tipo = barra.dataset.corre;
    const dados = tipo === "avisos" ? clube.avisos : clube.parceiros[tipo];
    const bloco = barra.closest(".faixa, .avisos");
    if (!dados.length) {
      bloco.hidden = true;
      return;
    }
    if (tipo !== "avisos") bloco.querySelector("h2").textContent = TITULOS[tipo][dados.length === 1 ? 0 : 1];
    // Com uma ou duas empresas, repetir o logo pareceria defeito: ficam fixas
    if (tipo !== "avisos" && dados.length < 3) {
      const fixos = document.createElement("ul");
      dados.forEach((d) => fixos.append(criarItem(tipo, d)));
      barra.append(fixos);
      bloco.classList.add("fixa");
      bloco.querySelector(".pausa").remove();
      return;
    }
    const trilho = document.createElement("div");
    trilho.className = "trilho";
    barra.append(trilho);

    // Uma lista de verdade e cópias só visuais, até passar da largura da tela.
    // O trilho anda exatamente uma lista e recomeça, sem emenda visível.
    function montar() {
      const lista = document.createElement("ul");
      dados.forEach((d) => lista.append(criarItem(tipo, d)));
      trilho.replaceChildren(lista);
      const largura = lista.getBoundingClientRect().width;
      if (!largura) return;
      const copias = Math.ceil(barra.clientWidth / largura);
      for (let i = 0; i < copias; i++) {
        const copia = lista.cloneNode(true);
        copia.setAttribute("aria-hidden", "true");
        copia.querySelectorAll("a").forEach((a) => (a.tabIndex = -1));
        trilho.append(copia);
      }
      trilho.style.setProperty("--passo", `-${largura}px`);
      trilho.style.animationDuration = `${largura / Number(barra.dataset.ritmo)}s`;
    }
    montar();
    document.fonts.ready.then(montar);
    let larguraTela = barra.clientWidth;
    window.addEventListener("resize", () => {
      if (barra.clientWidth === larguraTela) return;
      larguraTela = barra.clientWidth;
      montar();
    });

    const pausa = bloco.querySelector(".pausa");
    const nome = pausa.getAttribute("aria-label").replace("Pausar ", "");
    pausa.addEventListener("click", () => {
      const parada = bloco.classList.toggle("parada");
      pausa.setAttribute("aria-label", `${parada ? "Continuar" : "Pausar"} ${nome}`);
    });
  });

  // Filme: carrega e toca só quando aparece na tela, e para na cena final
  const filme = document.querySelector(".filme");
  const video = filme.querySelector("video");
  const pausaFilme = filme.querySelector(".pausa");
  let pausadoPelaPessoa = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function estadoFilme() {
    filme.classList.toggle("parada", video.paused);
    pausaFilme.setAttribute("aria-label", video.ended ? "Ver o filme de novo" : video.paused ? "Tocar filme" : "Pausar filme");
  }
  video.addEventListener("play", estadoFilme);
  video.addEventListener("pause", estadoFilme);
  video.addEventListener("ended", estadoFilme);
  estadoFilme();
  pausaFilme.addEventListener("click", () => {
    pausadoPelaPessoa = !video.paused;
    if (video.paused) video.play().catch(estadoFilme);
    else video.pause();
  });
  new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) video.pause();
      else if (!pausadoPelaPessoa && !video.ended) video.play().catch(estadoFilme);
    },
    { threshold: 0.25 }
  ).observe(filme);

  // Escudo: aproxima o símbolo escolhido
  const palco = document.querySelector(".palco");
  const imagem = palco.querySelector("img");
  const simbolos = [...document.querySelectorAll(".simbolos button")];
  const inteiro = document.querySelector(".ver-inteiro");

  function mostrar(botao) {
    simbolos.forEach((b) => b.setAttribute("aria-pressed", String(b === botao)));
    inteiro.hidden = !botao;
    palco.classList.toggle("perto", !!botao);
    if (!botao) {
      imagem.style.transform = "";
      return;
    }
    const x = Number(botao.dataset.x);
    const y = Number(botao.dataset.y);
    const zoom = Number(botao.dataset.zoom);
    // Leva o ponto (x, y) da imagem, em %, para o centro do palco
    imagem.style.transform = `translate(${(50 - x) * zoom}%, ${(50 - y) * zoom}%) scale(${zoom})`;
  }
  simbolos.forEach((b) =>
    b.addEventListener("click", () => mostrar(b.getAttribute("aria-pressed") === "true" ? null : b))
  );
  inteiro.addEventListener("click", () => {
    mostrar(null);
    simbolos[0].focus({ preventScroll: true });
  });

  // Links que já escolhem o assunto e, às vezes, começam a mensagem
  const form = document.querySelector("#form-contato");
  let sugestao = "";
  document.addEventListener("click", (e) => {
    const link = e.target.closest("[data-assunto]");
    if (!link) return;
    form.elements.assunto.value = link.dataset.assunto;
    // Nunca apaga o que a pessoa já escreveu
    const { mensagem } = form.elements;
    if (mensagem.value.trim() === sugestao) mensagem.value = sugestao = link.dataset.mensagem ?? "";
  });

  // Formulário: abre o WhatsApp com a mensagem pronta
  const aviso = document.querySelector("#aviso");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const numero = clube.whatsapp.replace(/\D/g, "");
    if (!numero) {
      aviso.textContent = "O WhatsApp do clube ainda não foi cadastrado neste site. Sua mensagem não foi enviada.";
      return;
    }
    aviso.textContent = "";
    const d = new FormData(form);
    const texto = `Olá! Meu nome é ${d.get("nome").trim()}.\nAssunto: ${d.get("assunto")}\n\n${d.get("mensagem").trim()}`;
    window.location.href = `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
  });

  // Redes sociais: no contato e no rodapé
  const montarRedes = () => document.querySelectorAll(".redes").forEach((lista) => {
    Object.entries(clube.redes).forEach(([rede, url]) => {
      if (!url) return;
      const li = novo("li");
      const a = novo("a", "", rede);
      a.href = url;
      li.append(a);
      lista.append(li);
    });
    lista.hidden = !lista.children.length;
  });

  carregar()
    .catch((erro) => console.warn("Usando o conteúdo de config.js:", erro.message))
    .finally(() => {
      montarBarras();
      montarRedes();
    });
})();
