// Página de contato: o formulário abre o WhatsApp com a mensagem pronta
(function () {
  const clube = window.CLUBE;
  const { ler, usarConfiguracoes, montarBarras, montarRedes } = window.SITE;
  const form = document.querySelector("#form-contato");

  // Quem vem de um botão do site já chega com o assunto escolhido
  const ASSUNTOS = { patrocinio: "Quero patrocinar", modalidade: "Quero participar de uma modalidade", atleta: "Sou atleta", torcer: "Quero torcer e ajudar" };
  const vindo = new URLSearchParams(location.search);
  const assunto = ASSUNTOS[vindo.get("assunto")];
  if (assunto) form.elements.assunto.value = assunto;
  const nome = (vindo.get("nome") ?? "").slice(0, 60);
  if (vindo.get("assunto") === "modalidade" && nome) form.elements.mensagem.value = `Tenho interesse em ${nome}.`;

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

  ler("configuracoes?select=*")
    .then(([config]) => usarConfiguracoes(config))
    .catch((erro) => console.warn("Usando o conteúdo de config.js:", erro.message))
    .finally(() => {
      montarBarras();
      montarRedes();
      window.SITE.montarComuns();
    });
})();
