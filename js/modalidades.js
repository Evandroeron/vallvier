// Página de modalidades: a escolhida fica no endereço, como em modalidades.html#futsal
(function () {
  const { ler, usarConfiguracoes, apelido, estatua, novo, criarItem, montarBarras, montarRedes } = window.SITE;
  const titulo = document.title;
  const nomes = document.querySelector(".esportes");
  const painel = document.querySelector(".esporte");

  function mostrar(m, patrocinadores) {
    const texto = novo("div", "esporte-texto");
    const participar = novo("a", "botao", "Quero participar");
    participar.href = `contato.html?assunto=modalidade&nome=${encodeURIComponent(m.nome)}`;
    texto.append(novo("h2", "", m.nome), novo("p", "", m.descricao), participar);

    const palco = novo("div", "esporte-palco");
    const img = estatua(m.nome, "(max-width: 52rem) 100vw, 55vw");
    img.alt = `O leão do Vallvier: ${m.nome}`;
    palco.append(img, texto);

    const lado = novo("div", "esporte-equipe");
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
      lado.append(novo("h3", "", "Patrocinadores da modalidade"));
      const logos = novo("ul", "apoio");
      apoio.forEach((p) => logos.append(criarItem("patrocinador", p)));
      lado.append(logos);
    }
    painel.replaceChildren(palco, lado);
    painel.hidden = false;
    document.title = `${m.nome} no ${window.CLUBE.nome}`;
  }

  async function carregar() {
    const [[config], patrocinadores, modalidades] = await Promise.all([
      ler("configuracoes?select=*"),
      ler("patrocinadores?select=*&order=ordem,id"),
      ler("modalidades?select=*,pessoas(*),patrocinador_modalidades(patrocinador_id)&order=ordem,id&pessoas.order=ordem,id"),
    ]);
    usarConfiguracoes(config);
    if (!modalidades.length) {
      nomes.replaceWith(novo("p", "equipe-vazia", "As modalidades serão anunciadas em breve."));
      return;
    }
    const links = modalidades.map((m) => {
      const a = novo("a", "", m.nome);
      a.href = `#${apelido(m.nome)}`;
      const li = novo("li");
      li.append(a);
      nomes.append(li);
      return a;
    });

    function escolher() {
      const i = Math.max(0, links.findIndex((a) => a.hash === location.hash));
      links.forEach((a, k) => (k === i ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
      mostrar(modalidades[i], patrocinadores);
      // No celular os nomes ficam em uma linha que desliza: mostra o escolhido
      const { left, width } = links[i].getBoundingClientRect();
      nomes.scrollBy({ left: left + width / 2 - innerWidth / 2 });
    }
    addEventListener("hashchange", escolher);
    escolher();
  }

  carregar()
    .catch((erro) => {
      console.warn("Banco fora do ar:", erro.message);
      document.title = titulo;
      nomes.replaceWith(novo("p", "equipe-vazia", "Não foi possível carregar as modalidades agora. Atualize a página em alguns minutos."));
    })
    .finally(() => {
      montarBarras();
      montarRedes();
      window.SITE.montarComuns();
    });
})();
