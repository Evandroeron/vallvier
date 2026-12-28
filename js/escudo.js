// Página do escudo: aproxima o símbolo escolhido
(function () {
  const { ler, usarConfiguracoes, montarBarras, montarRedes, montarComuns } = window.SITE;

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

  ler("configuracoes?select=*")
    .then(([config]) => usarConfiguracoes(config))
    .catch((erro) => console.warn("Usando o conteúdo de config.js:", erro.message))
    .finally(() => {
      montarBarras();
      montarRedes();
      montarComuns();
    });
})();
