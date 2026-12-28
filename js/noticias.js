// Página de notícias: a lista inteira ou, com ?id= no endereço, uma notícia aberta
(function () {
  const clube = window.CLUBE;
  const { ler, usarConfiguracoes, novo, montarBarras, montarRedes, montarComuns, cartaoNoticia, dataCurta } = window.SITE;
  const pagina = document.querySelector(".noticias-pagina");
  const id = Number(new URLSearchParams(location.search).get("id"));

  const recado = (texto) => pagina.append(novo("p", "equipe-vazia", texto));

  function abrir(n) {
    const volta = novo("a", "noticia-volta", "Todas as notícias");
    volta.href = "noticias.html";
    if (!n) {
      pagina.replaceChildren(volta, novo("h1", "", "Notícia não encontrada"));
      recado("Ela pode ter sido retirada do site.");
      return;
    }
    document.title = `${n.titulo} | ${clube.nome}`;
    const artigo = novo("article", "noticia-aberta");
    const hora = novo("time", "", dataCurta(n.publicada_em, { day: "numeric", month: "long", year: "numeric" }));
    hora.dateTime = n.publicada_em;
    artigo.append(hora, novo("h1", "", n.titulo));
    if (n.resumo) artigo.append(novo("p", "noticia-resumo", n.resumo));
    if (n.imagem) {
      const img = novo("img");
      img.src = n.imagem;
      img.alt = "";
      artigo.append(img);
    }
    // Cada linha em branco no texto separa um parágrafo
    n.texto.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean).forEach((t) => artigo.append(novo("p", "", t)));
    pagina.replaceChildren(volta, artigo);
  }

  function listar(noticias) {
    pagina.querySelector("ul").replaceChildren(...noticias.map(cartaoNoticia));
    if (!noticias.length) recado("Ainda não há notícias publicadas.");
  }

  ler("configuracoes?select=*")
    .then(([config]) => usarConfiguracoes(config))
    .catch((erro) => console.warn("Usando o conteúdo de config.js:", erro.message))
    .finally(() => {
      montarBarras();
      montarRedes();
      montarComuns();
    });

  (id
    ? ler(`noticias?select=*&id=eq.${id}`).then(([n]) => abrir(n))
    : ler("noticias?select=id,titulo,resumo,imagem,publicada_em&order=publicada_em.desc,id.desc&limit=60").then(listar)
  ).catch((erro) => {
    console.warn("Banco fora do ar:", erro.message);
    recado("Não foi possível carregar as notícias agora. Atualize a página em alguns minutos.");
  });
})();
