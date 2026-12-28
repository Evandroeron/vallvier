(function () {
  const { url, chave } = window.CLUBE.banco;
  const banco = window.supabase.createClient(url, chave);
  const $ = (s, onde = document) => onde.querySelector(s);
  const conteudo = $("#conteudo");
  const FUNCOES = ["Jogador", "Jogadora", "Atleta", "Treinador", "Treinadora", "Auxiliar técnico", "Preparador físico", "Fisioterapeuta", "Médico", "Médica", "Nutricionista", "Psicólogo", "Psicóloga", "Massagista", "Roupeiro", "Coordenador", "Diretor", "Presidente"];
  const NIVEIS = { master: "Patrocinador master", oficial: "Patrocinador oficial", apoiador: "Apoiador", modalidade: "Só na modalidade" };

  // ---------- Utilidades ----------
  // Cria elementos sempre com textContent: nada digitado no painel vira código.
  function el(tag, props = {}, ...filhos) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (k in e && k !== "list") e[k] = v;
      else e.setAttribute(k, v);
    }
    e.append(...filhos.filter((f) => f != null));
    return e;
  }
  const imagem = (caminho) => (caminho.startsWith("img/") ? `../${caminho}` : caminho);

  let relogio;
  function avisar(texto, erro = false) {
    const a = $("#aviso");
    a.textContent = texto;
    a.classList.toggle("erro", erro);
    clearTimeout(relogio);
    relogio = setTimeout(() => (a.textContent = ""), erro ? 8000 : 3500);
  }

  function explicar(erro) {
    if (erro.code === "23505") return "Já existe um item com esse nome.";
    if (erro.code === "23514") return "Algum campo está fora do formato. Confira os links e os tamanhos dos textos.";
    if (erro.code === "42501" || erro.status === 403) return "Seu acesso não permite esta alteração. Saia e entre de novo.";
    if (/fetch|network/i.test(erro.message || "")) return "Sem conexão com o banco. Confira a internet e tente de novo.";
    return erro.message || "Não foi possível concluir. Tente de novo.";
  }
  const ok = ({ data, error }) => {
    if (error) throw error;
    return data;
  };
  // Executa uma alteração, trava o botão e avisa o resultado
  async function fazer(botao, tarefa, mensagem) {
    if (botao) botao.disabled = true;
    try {
      await tarefa();
      if (mensagem) avisar(mensagem);
      return true;
    } catch (erro) {
      console.error(erro);
      avisar(explicar(erro), true);
      return false;
    } finally {
      if (botao) botao.disabled = false;
    }
  }

  // Reduz a foto no aparelho. Regravar também apaga a localização embutida nela.
  async function enviarImagem(arquivo, pasta, lado, transparente = false) {
    let bitmap;
    try {
      bitmap = await createImageBitmap(arquivo);
    } catch {
      throw new Error("Este arquivo não é uma imagem que o navegador consiga abrir. Use JPG ou PNG.");
    }
    const escala = Math.min(1, lado / Math.max(bitmap.width, bitmap.height));
    const tela = el("canvas", { width: Math.round(bitmap.width * escala), height: Math.round(bitmap.height * escala) });
    const c = tela.getContext("2d");
    if (!transparente) {
      c.fillStyle = "#fff";
      c.fillRect(0, 0, tela.width, tela.height);
    }
    c.drawImage(bitmap, 0, 0, tela.width, tela.height);
    const formato = transparente ? "image/png" : "image/jpeg";
    const blob = await new Promise((r) => tela.toBlob(r, formato, 0.88));
    const caminho = `${pasta}/${crypto.randomUUID()}.${transparente ? "png" : "jpg"}`;
    ok(await banco.storage.from("imagens").upload(caminho, blob, { contentType: formato, cacheControl: "31536000" }));
    return banco.storage.from("imagens").getPublicUrl(caminho).data.publicUrl;
  }
  // Falhar aqui só deixa um arquivo sobrando, então não interrompe a pessoa
  async function apagarImagens(enderecos) {
    const base = banco.storage.from("imagens").getPublicUrl("").data.publicUrl.replace(/\/?$/, "/");
    const caminhos = enderecos.filter((e) => e && e.startsWith(base)).map((e) => e.slice(base.length));
    if (!caminhos.length) return;
    const { error } = await banco.storage.from("imagens").remove(caminhos);
    if (error) console.warn("Imagem antiga não foi apagada:", error.message);
  }

  // ---------- Entrada ----------
  const formEntrar = $("#form-entrar");
  const formSenha = $("#form-senha");
  function tela(qual) {
    $("#entrada").hidden = qual === "painel";
    formEntrar.hidden = qual !== "entrar";
    formSenha.hidden = qual !== "senha";
    $("#painel").hidden = qual !== "painel";
  }

  async function abrir() {
    const { data } = await banco.auth.getSession();
    if (!data.session) return tela("entrar");
    const { data: situacao, error } = await banco.rpc("minha_situacao");
    if (error) {
      tela("entrar");
      $(".recado", formEntrar).textContent = explicar(error);
    } else if (situacao === "trocar_senha") tela("senha");
    else if (situacao === "admin") {
      tela("painel");
      mostrarAba(location.hash.slice(1));
    } else {
      await banco.auth.signOut();
      tela("entrar");
      $(".recado", formEntrar).textContent = "Esta conta não tem acesso ao painel.";
    }
  }

  formEntrar.addEventListener("submit", async (e) => {
    e.preventDefault();
    const recado = $(".recado", formEntrar);
    const botao = $("button", formEntrar);
    recado.textContent = "";
    botao.disabled = true;
    const { error } = await banco.auth.signInWithPassword({
      email: formEntrar.elements.email.value.trim(),
      password: formEntrar.elements.senha.value,
    });
    botao.disabled = false;
    if (error) {
      recado.textContent =
        error.code === "invalid_credentials" ? "E-mail ou senha incorretos."
        : error.status === 429 ? "Muitas tentativas. Espere alguns minutos e tente de novo."
        : explicar(error);
      return;
    }
    await abrir();
    formEntrar.reset();
  });

  formSenha.addEventListener("submit", async (e) => {
    e.preventDefault();
    const recado = $(".recado", formSenha);
    const { nova, repetida } = formSenha.elements;
    if (nova.value !== repetida.value) {
      recado.textContent = "As duas senhas estão diferentes.";
      return;
    }
    recado.textContent = "";
    const botao = $("button", formSenha);
    botao.disabled = true;
    const { error } = await banco.auth.updateUser({ password: nova.value });
    botao.disabled = false;
    if (error) {
      recado.textContent =
        error.code === "same_password" ? "Escolha uma senha diferente da provisória."
        : error.code === "weak_password" ? "Essa senha é fraca. Use uma mais longa, misturando letras e números."
        : explicar(error);
      return;
    }
    formSenha.reset();
    await abrir();
    avisar("Senha criada");
  });

  $("#sair").addEventListener("click", async () => {
    await banco.auth.signOut();
    conteudo.replaceChildren();
    tela("entrar");
  });

  // ---------- Janela de edição ----------
  // salvar() recebe o formulário; a janela só fecha se der certo
  function janela(titulo, campos, salvar) {
    const dialogo = $("#janela");
    const form = el("form", {},
      el("h2", { textContent: titulo }),
      ...campos,
      el("p", { className: "recado", role: "alert" }),
      el("div", { className: "rodape-janela" },
        el("button", { type: "button", textContent: "Cancelar", onclick: () => dialogo.close() }),
        el("button", { className: "principal", textContent: "Salvar" })));
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const botao = $(".principal", form);
      const recado = $(".recado", form);
      recado.textContent = "";
      botao.disabled = true;
      botao.textContent = "Salvando…";
      try {
        await salvar(form.elements);
        dialogo.close();
        avisar("Salvo");
        await mostrarAba(abaAtual);
      } catch (erro) {
        console.error(erro);
        recado.textContent = explicar(erro);
      }
      botao.disabled = false;
      botao.textContent = "Salvar";
    });
    dialogo.replaceChildren(form);
    dialogo.showModal();
  }
  const campo = (rotulo, props) => el("label", {}, rotulo, el("input", props));
  const marcar = (rotulo, props) => el("label", { className: "marcar" }, el("input", { type: "checkbox", ...props }), rotulo);
  function campoImagem(rotulo, atual) {
    const previa = el("img", { className: "previa", alt: "Imagem atual", hidden: !atual });
    if (atual) previa.src = imagem(atual);
    return [previa, campo(rotulo, {
      name: "arquivo", type: "file", accept: "image/*", required: false,
      onchange: (e) => {
        const f = e.target.files[0];
        if (!f) return;
        previa.src = URL.createObjectURL(f);
        previa.hidden = false;
      },
    })];
  }
  function linkValido(texto) {
    const t = texto.trim();
    if (!t) return "";
    const completo = /^https?:\/\//i.test(t) ? t : `https://${t}`;
    if (!URL.canParse(completo) || !new URL(completo).hostname.includes(".")) throw new Error(`O link "${t}" não parece certo. Exemplo: https://www.empresa.com.br`);
    return new URL(completo).href;
  }

  // ---------- Listas ----------
  async function mover(tabela, itens, i, passo, botao) {
    const nova = [...itens];
    [nova[i], nova[i + passo]] = [nova[i + passo], nova[i]];
    const certo = await fazer(botao, async () => {
      for (const [ordem, item] of nova.entries())
        if (item.ordem !== ordem) ok(await banco.from(tabela).update({ ordem }).eq("id", item.id));
    });
    if (certo) mostrarAba(abaAtual);
  }
  function acoes(tabela, itens, i, { editar, pergunta, antes, extra, fixo = false }) {
    const item = itens[i];
    return el("div", { className: "acoes" },
      extra,
      el("button", { type: "button", className: "mover", textContent: "↑", ariaLabel: `Subir ${item.nome}`, disabled: fixo || i === 0, onclick: (e) => mover(tabela, itens, i, -1, e.currentTarget) }),
      el("button", { type: "button", className: "mover", textContent: "↓", ariaLabel: `Descer ${item.nome}`, disabled: fixo || i === itens.length - 1, onclick: (e) => mover(tabela, itens, i, 1, e.currentTarget) }),
      el("button", { type: "button", textContent: "Editar", ariaLabel: `Editar ${item.nome}`, onclick: () => editar(item) }),
      el("button", {
        type: "button", className: "perigo", textContent: "Excluir", ariaLabel: `Excluir ${item.nome}`,
        onclick: async (e) => {
          if (!confirm(pergunta)) return;
          const certo = await fazer(e.currentTarget, async () => {
            const imagens = await antes(item);
            ok(await banco.from(tabela).delete().eq("id", item.id));
            await apagarImagens(imagens);
          }, "Excluído");
          if (certo) mostrarAba(abaAtual);
        },
      }));
  }
  const proxima = (itens) => Math.max(-1, ...itens.map((x) => x.ordem)) + 1;
  const selo = (item) => (item.ativo ? null : el("span", { className: "selo", textContent: "Oculto no site" }));

  // ---------- Vigência dos patrocinadores ----------
  // A regra que tira do site está no banco (private.vigente). Aqui ela só é explicada na tela.
  const SITUACOES = { vigente: "No prazo", vencendo: "Vence em até 30 dias", carencia: "Em carência", vencido: "Vencido", agendado: "Ainda não começou", semprazo: "Sem data de saída", oculto: "Oculto" };
  const filtro = { nome: "", nivel: "", situacao: "" };
  const simples = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  // Datas como "AAAA-MM-DD", pelo dia de Brasília
  const hoje = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const somar = (data, dias) => new Date(Date.parse(data) + dias * 864e5).toISOString().slice(0, 10);
  const distancia = (de, ate) => Math.round((Date.parse(ate) - Date.parse(de)) / 864e5);
  const br = (data) => data.split("-").reverse().join("/");
  function maisUmAno(data) {
    const [a, m, d] = data.split("-");
    return m === "02" && d === "29" ? `${Number(a) + 1}-02-28` : `${Number(a) + 1}-${m}-${d}`;
  }
  const emDias = (n) => (n === 0 ? "hoje" : n === 1 ? "amanhã" : `em ${n} dias`);

  function vigencia(p) {
    const { entrada, saida, carencia_dias: carencia } = p.contrato ?? {};
    const h = hoje();
    if (!p.ativo) return { tipo: "oculto", noSite: false, frase: saida ? `Saída em ${br(saida)}.` : "Você escolheu não mostrar no site." };
    if (entrada && h < entrada) return { tipo: "agendado", noSite: false, frase: `Entra no site em ${br(entrada)}.` };
    if (!saida) return { tipo: "semprazo", noSite: true, frase: "Fica no site até você definir uma data." };
    const fim = somar(saida, carencia);
    if (h > fim) return { tipo: "vencido", noSite: false, frase: `Venceu em ${br(saida)} e saiu do site em ${br(somar(fim, 1))}.` };
    if (h > saida) return { tipo: "carencia", noSite: true, frase: `Venceu em ${br(saida)}. Último dia no site: ${br(fim)}.` };
    const falta = distancia(h, saida);
    return { tipo: falta <= 30 ? "vencendo" : "vigente", noSite: true, frase: `Vence ${falta <= 30 ? `${emDias(falta)}, ` : "em "}${br(saida)}. Com a carência, fica até ${br(fim)}.` };
  }
  const seloVigencia = (v) => el("span", { className: `selo ${v.tipo}`, textContent: SITUACOES[v.tipo] });

  async function lerPatrocinadores() {
    const lista = ok(await banco.from("patrocinadores").select("*, contratos(*), patrocinador_modalidades(modalidade_id)").order("ordem").order("id"));
    return lista.map(({ contratos, ...p }) => ({ ...p, contrato: Array.isArray(contratos) ? contratos[0] : contratos }));
  }

  function telefone(texto) {
    let n = texto.replace(/\D/g, "");
    if (n.length === 10 || n.length === 11) n = `55${n}`;
    if (n && !/^55\d{10,11}$/.test(n)) throw new Error("Confira o WhatsApp: DDD e número, como (49) 99999-9999.");
    return n;
  }

  function renovar(p) {
    const { saida } = p.contrato;
    const sugestao = maisUmAno(saida) > hoje() ? maisUmAno(saida) : `${hoje().slice(0, 4)}-12-31`;
    janela(`Renovar ${p.nome}`, [
      el("p", { textContent: `Saída atual: ${br(saida)}.` }),
      campo("Nova data de saída", { name: "saida", type: "date", value: sugestao, required: true }),
      p.ativo ? null : el("p", { textContent: "Esta empresa está oculta. Para voltar ao site, marque “Mostrar no site” em Editar." }),
    ].filter(Boolean), async (f) => {
      if (f.saida.value <= saida) throw new Error("A nova data precisa ser depois da saída atual.");
      ok(await banco.from("contratos").update({ saida: f.saida.value }).eq("patrocinador_id", p.id).select().single());
    });
  }

  function editarPatrocinador(item, modalidades) {
    const c = item?.contrato ?? {};
    const ligadas = item ? item.patrocinador_modalidades.map((v) => v.modalidade_id) : [];
    const nivel = el("select", { name: "nivel" }, ...Object.entries(NIVEIS).map(([v, t]) => el("option", { value: v, textContent: t })));
    nivel.value = item?.nivel ?? "oficial";
    const entrada = el("input", { name: "entrada", type: "date", value: c.entrada ?? (item ? "" : hoje()) });
    const saida = el("input", { name: "saida", type: "date", value: c.saida ?? "" });
    const carencia = el("input", { name: "carencia", type: "number", min: 0, max: 365, required: true, value: c.carencia_dias ?? 30 });
    const resumo = el("p", { className: "resumo", role: "status" });
    const atualizar = () => {
      resumo.textContent = !saida.value ? "Sem data de saída: fica no site até você definir uma."
        : `Contrato até ${br(saida.value)}. Sem renovação, o último dia no site é ${br(somar(saida.value, Number(carencia.value) || 0))}.`;
    };
    [entrada, saida, carencia].forEach((i) => i.addEventListener("input", atualizar));
    const ano = Number(hoje().slice(0, 4));
    const atalho = (texto, data) => el("button", { type: "button", textContent: texto, onclick: () => { saida.value = data(); atualizar(); } });
    atualizar();
    janela(item ? "Editar patrocinador" : "Novo patrocinador", [
      campo("Nome da empresa", { name: "nome", value: item?.nome ?? "", required: true, maxLength: 120 }),
      el("label", {}, "Tipo", nivel),
      ...campoImagem("Logo (JPG ou PNG, de preferência com fundo branco)", item?.logo),
      campo("Site da empresa (opcional)", { name: "site", value: item?.site ?? "", inputMode: "url", placeholder: "https://" }),
      el("fieldset", {}, el("legend", { textContent: "Prazo" }),
        el("div", { className: "par" }, el("label", {}, "Entrada", entrada), el("label", {}, "Saída", saida)),
        el("div", { className: "atalhos" },
          atalho(`31/12/${ano}`, () => `${ano}-12-31`),
          atalho(`31/12/${ano + 1}`, () => `${ano + 1}-12-31`),
          atalho("1 ano após a entrada", () => maisUmAno(entrada.value || hoje())),
          atalho("Sem data", () => "")),
        el("label", {}, "Dias de carência depois da saída", carencia),
        resumo),
      el("fieldset", {}, el("legend", { textContent: "Contato (só você vê)" }),
        campo("Pessoa responsável", { name: "contato_nome", value: c.contato_nome ?? "", maxLength: 120 }),
        campo("WhatsApp", { name: "contato_telefone", value: c.contato_telefone ?? "", inputMode: "tel", placeholder: "(49) 99999-9999" }),
        campo("E-mail", { name: "contato_email", type: "email", value: c.contato_email ?? "", maxLength: 200 }),
        el("label", {}, "Valor combinado e observações", el("textarea", { name: "observacoes", rows: 3, maxLength: 2000, value: c.observacoes ?? "" }))),
      el("fieldset", {}, el("legend", { textContent: "Também aparece nestas modalidades" }),
        ...modalidades.map((m) => marcar(m.nome, { name: "modalidade", value: m.id, checked: ligadas.includes(m.id) }))),
      marcar("Mostrar no site", { name: "ativo", checked: item?.ativo ?? true }),
    ], async (f) => {
      const site = linkValido(f.site.value);
      const numero = telefone(f.contato_telefone.value);
      const marcadas = [...document.querySelectorAll("#janela [name=modalidade]:checked")].map((x) => Number(x.value));
      if (entrada.value && saida.value && saida.value < entrada.value) throw new Error("A data de saída precisa ser depois da entrada.");
      if (f.nivel.value === "modalidade" && !marcadas.length) throw new Error("Marque pelo menos uma modalidade.");
      const arquivo = f.arquivo.files[0];
      if (!arquivo && !item) throw new Error("Escolha o logo da empresa.");
      const logo = arquivo ? await enviarImagem(arquivo, "logos", 1000) : item.logo;
      try {
        ok(await banco.rpc("salvar_patrocinador", {
          p_id: item?.id ?? null,
          dados: { nome: f.nome.value.trim(), nivel: f.nivel.value, site, logo, ativo: f.ativo.checked },
          contrato: {
            entrada: entrada.value || null, saida: saida.value || null, carencia_dias: Number(carencia.value),
            contato_nome: f.contato_nome.value.trim(), contato_telefone: numero,
            contato_email: f.contato_email.value.trim(), observacoes: f.observacoes.value.trim(),
          },
          modalidades: marcadas,
        }));
      } catch (erro) {
        if (arquivo) await apagarImagens([logo]);
        throw erro;
      }
      if (arquivo && item) await apagarImagens([item.logo]);
    });
  }

  // ---------- Jogos e eventos ----------
  // Os horários são sempre os de Brasília, onde quer que o aparelho esteja
  const dataHora = (t) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(t)).replace(",", "");
  const paraCampo = (t) => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).format(new Date(t)).replace(" ", "T");
  const doCampo = (v) => new Date(`${v}:00-03:00`);

  function editarEvento(item, modalidades) {
    const opcoes = (nome, pares, valor) => {
      const s = el("select", { name: nome }, ...pares.map(([v, t]) => el("option", { value: v, textContent: t })));
      s.value = valor;
      return s;
    };
    const tipo = opcoes("tipo", [["jogo", "Jogo"], ["evento", "Evento"]], item?.tipo ?? "jogo");
    const adversario = campo("Adversário", { name: "adversario", value: item?.adversario ?? "", maxLength: 80 });
    const mando = el("label", {}, "Onde o Vallvier joga", opcoes("mando", [["casa", "Em casa"], ["fora", "Fora de casa"]], item && !item.em_casa ? "fora" : "casa"));
    const titulo = campo("Nome do evento", { name: "titulo", value: item?.titulo ?? "", maxLength: 120, placeholder: "Apresentação da equipe" });
    const [previa, arquivo] = campoImagem("Imagem", item?.imagem);
    const trocar = () => {
      const jogo = tipo.value === "jogo";
      adversario.hidden = mando.hidden = !jogo;
      titulo.hidden = jogo;
      // Campo escondido não pode ser obrigatório, senão o navegador trava o envio
      $("input", adversario).required = jogo;
      $("input", titulo).required = !jogo;
      arquivo.firstChild.textContent = jogo ? "Escudo do adversário (opcional)" : "Cartaz ou foto (opcional)";
    };
    tipo.addEventListener("change", trocar);
    trocar();
    janela(item ? "Editar jogo ou evento" : "Novo jogo ou evento", [
      el("label", {}, "O que é", tipo), adversario, mando, titulo,
      el("label", {}, "Modalidade", opcoes("modalidade", [["", "Nenhuma em especial"], ...modalidades.map((m) => [m.id, m.nome])], item?.modalidade_id ?? "")),
      campo("Data e hora do início", { name: "inicio", type: "datetime-local", required: true, value: item ? paraCampo(item.inicio) : "" }),
      campo("Data e hora do fim (se deixar vazio, conta 3 horas)", { name: "fim", type: "datetime-local", value: item ? paraCampo(item.fim) : "" }),
      campo("Local", { name: "local", value: item?.local ?? "", maxLength: 160, placeholder: "Ginásio, rua e cidade" }),
      el("label", {}, "Detalhes (opcional)", el("textarea", { name: "descricao", rows: 2, maxLength: 300, value: item?.descricao ?? "", placeholder: "Campeonato, rodada, entrada gratuita" })),
      previa, arquivo,
      item?.imagem ? marcar("Tirar a imagem atual", { name: "semimagem" }) : null,
      campo("Link para ingresso, inscrição ou transmissão (opcional)", { name: "link", value: item?.link ?? "", inputMode: "url", placeholder: "https://" }),
      campo("Texto do botão desse link", { name: "link_texto", value: item?.link_texto ?? "", maxLength: 40, placeholder: "Comprar ingresso" }),
      el("label", {}, "Quando começa a aparecer no site", opcoes("dias_antes", [["", "Assim que eu salvar"], [30, "30 dias antes"], [15, "15 dias antes"], [7, "7 dias antes"], [1, "1 dia antes"]], item?.dias_antes ?? "")),
      el("label", {}, "Situação", opcoes("situacao", [["confirmado", "Confirmado"], ["adiado", "Adiado"], ["cancelado", "Cancelado"]], item?.situacao ?? "confirmado")),
      marcar("Mostrar no site", { name: "ativo", checked: item?.ativo ?? true }),
    ].filter(Boolean), async (f) => {
      const jogo = f.tipo.value === "jogo";
      const inicio = doCampo(f.inicio.value);
      const fim = f.fim.value ? doCampo(f.fim.value) : new Date(inicio.getTime() + 3 * 36e5);
      if (fim <= inicio) throw new Error("O fim precisa ser depois do início.");
      const link = linkValido(f.link.value);
      const foto = f.arquivo.files[0];
      const imagemNova = foto ? await enviarImagem(foto, "eventos", jogo ? 500 : 1200, jogo) : f.semimagem?.checked ? "" : item?.imagem ?? "";
      const dados = {
        tipo: f.tipo.value, titulo: jogo ? "" : f.titulo.value.trim(), adversario: jogo ? f.adversario.value.trim() : "",
        em_casa: f.mando.value === "casa", modalidade_id: Number(f.modalidade.value) || null,
        descricao: f.descricao.value.trim(), local: f.local.value.trim(), inicio, fim,
        dias_antes: f.dias_antes.value === "" ? null : Number(f.dias_antes.value), situacao: f.situacao.value,
        link, link_texto: f.link_texto.value.trim(), imagem: imagemNova, ativo: f.ativo.checked,
      };
      try {
        if (item) ok(await banco.from("eventos").update(dados).eq("id", item.id).select().single());
        else ok(await banco.from("eventos").insert(dados).select().single());
      } catch (erro) {
        if (foto) await apagarImagens([imagemNova]);
        throw erro;
      }
      if (item && item.imagem !== imagemNova) await apagarImagens([item.imagem]);
    });
  }

  // ---------- Abas ----------
  const abas = {
    async inicio() {
      const [itens, modalidades, config] = await Promise.all([
        lerPatrocinadores(),
        banco.from("modalidades").select("id, nome, ativo, pessoas(count)").order("ordem").then(ok),
        banco.from("configuracoes").select("whatsapp").single().then(ok),
      ]);
      const com = (tipo) => itens.filter((p) => vigencia(p).tipo === tipo).sort((a, b) => (a.contrato?.saida ?? "").localeCompare(b.contrato?.saida ?? ""));
      const cartao = (numero, texto, ir) => el("button", { type: "button", onclick: ir }, el("strong", { textContent: numero }), texto);
      const verSituacao = (s) => () => {
        Object.assign(filtro, { nome: "", nivel: "", situacao: s });
        mostrarAba("patrocinadores");
      };
      const grupo = (titulo, lista) => lista.length ? el("section", {}, el("h3", { textContent: titulo }),
        el("ul", { className: "lista" }, ...lista.map((p) => {
          const c = p.contrato;
          const texto = `Olá${c.contato_nome ? `, ${c.contato_nome}` : ""}! Aqui é do Vallvier. O patrocínio da ${p.nome} ${c.saida < hoje() ? "venceu" : "vence"} em ${br(c.saida)}. Vamos conversar sobre a renovação?`;
          return el("li", {}, el("img", { src: imagem(p.logo), alt: "" }),
            el("div", {}, el("strong", { textContent: p.nome }), el("small", { textContent: vigencia(p).frase })),
            el("div", { className: "acoes" },
              c.contato_telefone ? el("a", { className: "botao", href: `https://wa.me/${c.contato_telefone}?text=${encodeURIComponent(texto)}`, target: "_blank", rel: "noopener", textContent: "Chamar no WhatsApp" }) : null,
              el("button", { type: "button", className: "principal", textContent: "Renovar", ariaLabel: `Renovar ${p.nome}`, onclick: () => renovar(p) })));
        }))) : null;
      const semPrazo = com("semprazo").length;
      const semEquipe = modalidades.filter((m) => m.ativo && !m.pessoas[0].count).length;
      const tarefas = [
        config.whatsapp ? null : ["O formulário do site não envia mensagens: falta o WhatsApp do clube.", "Cadastrar", () => mostrarAba("contato")],
        semPrazo ? [`${semPrazo === 1 ? "1 empresa está" : `${semPrazo} empresas estão`} sem data de saída.`, "Ver empresas", verSituacao("semprazo")] : null,
        semEquipe ? [`${semEquipe === 1 ? "1 modalidade está" : `${semEquipe} modalidades estão`} sem equipe cadastrada.`, "Ver modalidades", () => mostrarAba("modalidades")] : null,
      ].filter(Boolean);
      const grupos = [
        grupo("Em carência: renove antes que saiam do site", com("carencia")),
        grupo("Vencem nos próximos 30 dias", com("vencendo")),
        grupo("Vencidos: já saíram do site", com("vencido")),
      ].filter(Boolean);
      return [
        el("h2", { textContent: "Início" }),
        el("div", { className: "cartoes" },
          cartao(itens.filter((p) => vigencia(p).noSite).length, "empresas no site", verSituacao("")),
          cartao(com("vencendo").length, "vencem em 30 dias", verSituacao("vencendo")),
          cartao(com("carencia").length, "em carência", verSituacao("carencia")),
          cartao(com("vencido").length, "vencidas", verSituacao("vencido"))),
        ...(grupos.length ? grupos : [el("p", { className: "vazio", textContent: "Nenhum contrato vencendo ou vencido." })]),
        tarefas.length ? el("section", {}, el("h3", { textContent: "Falta completar" }),
          el("ul", { className: "lista sem-imagem" }, ...tarefas.map(([t, b, ir]) => el("li", {}, el("span", { textContent: t }),
            el("div", { className: "acoes" }, el("button", { type: "button", textContent: b, onclick: ir })))))) : null,
      ].filter(Boolean);
    },

    async noticias() {
      const itens = ok(await banco.from("noticias").select("*").order("publicada_em", { ascending: false }).order("id", { ascending: false }));
      const editar = (item) => {
        const [previa, arquivo] = campoImagem("Foto (opcional)", item?.imagem);
        janela(item ? "Editar notícia" : "Nova notícia", [
          campo("Título", { name: "titulo", value: item?.titulo ?? "", required: true, maxLength: 140 }),
          el("label", {}, "Resumo, uma ou duas frases que aparecem na lista (opcional)", el("textarea", { name: "resumo", rows: 2, maxLength: 300, value: item?.resumo ?? "" })),
          el("label", {}, "Texto. Deixe uma linha em branco entre os parágrafos", el("textarea", { name: "texto", rows: 10, maxLength: 10000, required: true, value: item?.texto ?? "" })),
          previa, arquivo,
          item?.imagem ? marcar("Tirar a foto atual", { name: "semimagem" }) : null,
          campo("Data e hora da publicação", { name: "publicada_em", type: "datetime-local", required: true, value: paraCampo(item?.publicada_em ?? Date.now()) }),
          marcar("Mostrar no site", { name: "ativo", checked: item?.ativo ?? true }),
        ].filter(Boolean), async (f) => {
          const foto = f.arquivo.files[0];
          const imagemNova = foto ? await enviarImagem(foto, "noticias", 1600) : f.semimagem?.checked ? "" : item?.imagem ?? "";
          const dados = {
            titulo: f.titulo.value.trim(), resumo: f.resumo.value.trim(), texto: f.texto.value.trim(),
            imagem: imagemNova, publicada_em: doCampo(f.publicada_em.value), ativo: f.ativo.checked,
          };
          try {
            if (!dados.titulo) throw new Error("Escreva o título.");
            if (item) ok(await banco.from("noticias").update(dados).eq("id", item.id).select().single());
            else ok(await banco.from("noticias").insert(dados).select().single());
          } catch (erro) {
            if (foto) await apagarImagens([imagemNova]);
            throw erro;
          }
          if (item && item.imagem !== imagemNova) await apagarImagens([item.imagem]);
        });
      };
      const agora = Date.now();
      const situacaoDe = (n) => (!n.ativo ? ["Oculta", "", false] : Date.parse(n.publicada_em) > agora ? [`Aparece em ${dataHora(n.publicada_em)}`, "vencendo", false] : ["No site", "vigente", true]);
      const linha = (n) => {
        const [texto, cor, noSite] = situacaoDe(n);
        return el("li", { className: noSite ? "" : "oculto" },
          el("div", {}, el("strong", { textContent: n.titulo }), `${dataHora(n.publicada_em)} `, el("span", { className: `selo ${cor}`, textContent: texto })),
          el("div", { className: "acoes" },
            el("button", { type: "button", textContent: "Editar", ariaLabel: `Editar ${n.titulo}`, onclick: () => editar(n) }),
            el("button", {
              type: "button", className: "perigo", textContent: "Excluir", ariaLabel: `Excluir ${n.titulo}`,
              onclick: async (ev) => {
                if (!confirm(`Excluir "${n.titulo}"?`)) return;
                const certo = await fazer(ev.currentTarget, async () => {
                  ok(await banco.from("noticias").delete().eq("id", n.id));
                  await apagarImagens([n.imagem]);
                }, "Excluído");
                if (certo) mostrarAba(abaAtual);
              },
            })));
      };
      return [
        el("div", { className: "cabeca" }, el("h2", { textContent: "Notícias" }),
          el("button", { type: "button", className: "principal", textContent: "Nova notícia", onclick: () => editar(null) })),
        el("p", { className: "ajuda", textContent: "As três mais recentes aparecem na página inicial e todas ficam na página Notícias. Com a data no futuro, a notícia só aparece quando chegar a hora." }),
        itens.length ? el("ul", { className: "lista sem-imagem" }, ...itens.map(linha))
          : el("p", { className: "vazio", textContent: "Nenhuma notícia ainda. Toque em “Nova notícia” para publicar a primeira." }),
      ];
    },

    async agenda() {
      const [itens, modalidades] = await Promise.all([
        banco.from("eventos").select("*, modalidades(nome)").order("inicio").order("id").then(ok),
        banco.from("modalidades").select("id, nome").order("ordem").then(ok),
      ]);
      const nomeDe = (e) => (e.tipo === "evento" ? e.titulo : `${e.em_casa ? "Contra" : "Fora, contra"} ${e.adversario}`);
      const agora = Date.now();
      const situacaoDe = (e) => {
        const comeca = e.dias_antes == null ? 0 : Date.parse(e.inicio) - e.dias_antes * 864e5;
        if (Date.parse(e.fim) <= agora) return ["Já terminou", "", false];
        if (!e.ativo) return ["Oculto", "", false];
        if (e.situacao !== "confirmado") return [e.situacao === "adiado" ? "Adiado" : "Cancelado", "vencido", comeca <= agora];
        if (comeca > agora) return [`Aparece em ${dataHora(comeca).split(" ")[0]}`, "vencendo", false];
        return ["No site", "vigente", true];
      };
      const linha = (e) => {
        const [texto, cor, noSite] = situacaoDe(e);
        return el("li", { className: noSite ? "" : "oculto" },
          el("div", {}, el("strong", { textContent: nomeDe(e) }), `${dataHora(e.inicio)} `, el("span", { className: `selo ${cor}`, textContent: texto }),
            el("small", { textContent: [e.modalidades?.nome, e.local].filter(Boolean).join(", ") })),
          el("div", { className: "acoes" },
            el("button", { type: "button", textContent: "Editar", ariaLabel: `Editar ${nomeDe(e)}`, onclick: () => editarEvento(e, modalidades) }),
            el("button", {
              type: "button", className: "perigo", textContent: "Excluir", ariaLabel: `Excluir ${nomeDe(e)}`,
              onclick: async (ev) => {
                if (!confirm(`Excluir "${nomeDe(e)}"?`)) return;
                const certo = await fazer(ev.currentTarget, async () => {
                  ok(await banco.from("eventos").delete().eq("id", e.id));
                  await apagarImagens([e.imagem]);
                }, "Excluído");
                if (certo) mostrarAba(abaAtual);
              },
            })));
      };
      const proximos = itens.filter((e) => Date.parse(e.fim) > agora);
      const passados = itens.filter((e) => Date.parse(e.fim) <= agora).reverse();
      return [
        el("div", { className: "cabeca" }, el("h2", { textContent: "Jogos e eventos" }),
          el("button", { type: "button", className: "principal", textContent: "Novo jogo ou evento", onclick: () => editarEvento(null, modalidades) })),
        el("p", { className: "ajuda", textContent: "Aparecem no banner logo abaixo da abertura do site: o mais próximo em destaque e os cinco seguintes em lista. Cada um some sozinho quando termina. Sem nada marcado, o banner não aparece." }),
        proximos.length ? el("ul", { className: "lista sem-imagem" }, ...proximos.map(linha))
          : el("p", { className: "vazio", textContent: "Nada marcado. O banner está escondido no site." }),
        passados.length ? el("details", {}, el("summary", { textContent: `Já terminaram (${passados.length})` }),
          el("ul", { className: "lista sem-imagem" }, ...passados.map(linha))) : null,
      ].filter(Boolean);
    },

    async conta() {
      const { data } = await banco.auth.getSession();
      return [
        el("h2", { textContent: "Minha conta" }),
        el("p", { textContent: `Você entrou como ${data.session?.user.email ?? ""}.` }),
        el("form", {
          className: "formulario",
          onsubmit: (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = form.elements;
            fazer(e.submitter, async () => {
              if (f.nova.value !== f.repetida.value) throw new Error("As duas senhas estão diferentes.");
              const { error: errada } = await banco.auth.signInWithPassword({ email: data.session.user.email, password: f.atual.value });
              if (errada) throw errada.code === "invalid_credentials" ? new Error("A senha atual está incorreta.") : errada;
              const { error } = await banco.auth.updateUser({ password: f.nova.value });
              if (error) throw error.code === "same_password" ? new Error("A nova senha precisa ser diferente da atual.") : error;
              await banco.auth.signOut({ scope: "others" });
              form.reset();
            }, "Senha trocada. Os outros aparelhos foram desconectados.");
          },
        },
          campo("Senha atual", { name: "atual", type: "password", autocomplete: "current-password", required: true }),
          campo("Nova senha (pelo menos 10 caracteres)", { name: "nova", type: "password", autocomplete: "new-password", minLength: 10, required: true }),
          campo("Repita a nova senha", { name: "repetida", type: "password", autocomplete: "new-password", minLength: 10, required: true }),
          el("button", { className: "principal", textContent: "Trocar senha" })),
      ];
    },

    async barra() {
      const { avisos } = ok(await banco.from("configuracoes").select("avisos").single());
      const lista = el("ul", { className: "frases" });
      const linha = (texto) => {
        const li = el("li", {}, el("input", { value: texto, maxLength: 120, ariaLabel: "Frase da barra" }),
          el("button", { type: "button", className: "perigo", textContent: "Tirar", onclick: () => li.remove() }));
        return li;
      };
      avisos.forEach((a) => lista.append(linha(a)));
      return [
        el("h2", { textContent: "Barra do topo" }),
        el("p", { className: "ajuda", textContent: "Frases que correm na barra dourada, na ordem em que aparecem aqui. Sem nenhuma frase, a barra some do site." }),
        el("form", {
          className: "formulario",
          onsubmit: (e) => {
            e.preventDefault();
            const frases = [...lista.querySelectorAll("input")].map((i) => i.value.trim()).filter(Boolean);
            fazer(e.submitter, async () => ok(await banco.from("configuracoes").update({ avisos: frases }).eq("id", 1).select().single()), "Barra atualizada");
          },
        }, lista,
          el("button", {
            type: "button", textContent: "Adicionar frase",
            onclick: () => {
              if (lista.children.length >= 12) return avisar("O limite é de 12 frases.", true);
              lista.append(linha(""));
              lista.lastChild.firstChild.focus();
            },
          }),
          el("button", { className: "principal", textContent: "Salvar barra" })),
      ];
    },

    async patrocinadores() {
      const [itens, modalidades] = await Promise.all([
        lerPatrocinadores(),
        banco.from("modalidades").select("id, nome").order("ordem").then(ok),
      ]);
      const editar = (item) => editarPatrocinador(item, modalidades);
      const busca = el("input", { type: "search", placeholder: "Nome da empresa", value: filtro.nome, oninput: (e) => { filtro.nome = e.target.value; listar(); } });
      const escolha = (chave, opcoes) => {
        const s = el("select", { onchange: (e) => { filtro[chave] = e.target.value; listar(); } },
          el("option", { value: "", textContent: "Todos" }),
          ...Object.entries(opcoes).map(([v, t]) => el("option", { value: v, textContent: t })));
        s.value = filtro[chave];
        return s;
      };
      const area = el("div");
      function listar() {
        const nome = simples(filtro.nome);
        const filtrando = nome || filtro.nivel || filtro.situacao;
        const visiveis = itens.filter((p) =>
          simples(p.nome).includes(nome) && (!filtro.nivel || p.nivel === filtro.nivel) && (!filtro.situacao || vigencia(p).tipo === filtro.situacao));
        area.replaceChildren(visiveis.length
          ? el("ul", { className: "lista" }, ...visiveis.map((p) => {
              const v = vigencia(p);
              return el("li", { className: v.noSite ? "" : "oculto" },
                el("img", { src: imagem(p.logo), alt: "" }),
                el("div", {}, el("strong", { textContent: p.nome }), `${NIVEIS[p.nivel]} `, seloVigencia(v), el("small", { textContent: v.frase })),
                acoes("patrocinadores", itens, itens.indexOf(p), {
                  editar, fixo: Boolean(filtrando),
                  pergunta: `Excluir ${p.nome}? O contrato e o contato também serão apagados. Para só tirar do site, use “Mostrar no site” em Editar.`,
                  antes: async (x) => [x.logo],
                  extra: p.contrato?.saida ? el("button", { type: "button", textContent: "Renovar", ariaLabel: `Renovar ${p.nome}`, onclick: () => renovar(p) }) : null,
                }));
            }))
          : el("p", { className: "vazio", textContent: itens.length ? "Nenhum patrocinador com esses filtros." : "Nenhum patrocinador ainda. Toque em “Novo patrocinador” para começar." }));
      }
      listar();
      return [
        el("div", { className: "cabeca" }, el("h2", { textContent: "Patrocinadores e apoiadores" }),
          el("button", { type: "button", className: "principal", textContent: "Novo patrocinador", onclick: () => editar(null) })),
        el("p", { className: "ajuda", textContent: "Quando passa a data de saída, a empresa continua no site durante a carência. Depois ela sai sozinha, e o cadastro fica guardado aqui para renovar." }),
        el("div", { className: "filtros" },
          el("label", {}, "Buscar", busca),
          el("label", {}, "Tipo", escolha("nivel", NIVEIS)),
          el("label", {}, "Situação", escolha("situacao", SITUACOES))),
        area,
      ];
    },

    async modalidades() {
      const itens = ok(await banco.from("modalidades").select("*, pessoas(count)").order("ordem").order("id"));
      const editar = (item) => janela(item ? "Editar modalidade" : "Nova modalidade", [
        campo("Nome", { name: "nome", value: item?.nome ?? "", required: true, maxLength: 80 }),
        el("label", {}, "Descrição curta", el("textarea", { name: "descricao", rows: 3, maxLength: 400, value: item?.descricao ?? "" })),
        marcar("Mostrar no site", { name: "ativo", checked: item?.ativo ?? true }),
      ], async (f) => {
        const dados = { nome: f.nome.value.trim(), descricao: f.descricao.value.trim(), ativo: f.ativo.checked };
        if (item) ok(await banco.from("modalidades").update(dados).eq("id", item.id).select().single());
        else ok(await banco.from("modalidades").insert({ ...dados, ordem: proxima(itens) }).select().single());
      });
      return [
        el("div", { className: "cabeca" }, el("h2", { textContent: "Modalidades e equipes" }),
          el("button", { type: "button", className: "principal", textContent: "Nova modalidade", onclick: () => editar(null) })),
        itens.length
          ? el("ul", { className: "lista sem-imagem" }, ...itens.map((m, i) => {
              const n = m.pessoas[0].count;
              return el("li", { className: m.ativo ? "" : "oculto" },
                el("div", {}, el("strong", { textContent: m.nome }), `${n === 1 ? "1 pessoa" : `${n} pessoas`} na equipe `, selo(m)),
                acoes("modalidades", itens, i, {
                  editar,
                  pergunta: `Excluir ${m.nome}? ${n ? "A equipe cadastrada nela também será excluída." : ""}`,
                  antes: async (x) => ok(await banco.from("pessoas").select("foto").eq("modalidade_id", x.id)).map((p) => p.foto),
                  extra: el("button", { type: "button", className: "principal", textContent: "Equipe", ariaLabel: `Equipe de ${m.nome}`, onclick: () => mostrarAba(`equipe-${m.id}`) }),
                }));
            }))
          : el("p", { className: "vazio", textContent: "Nenhuma modalidade ainda. Toque em “Nova modalidade” para começar." }),
      ];
    },

    async equipe(id) {
      const [modalidade, itens] = await Promise.all([
        banco.from("modalidades").select("nome").eq("id", id).single().then(ok),
        banco.from("pessoas").select("*").eq("modalidade_id", id).order("ordem").order("id").then(ok),
      ]);
      const editar = (item) => janela(item ? "Editar pessoa" : "Nova pessoa", [
        campo("Nome", { name: "nome", value: item?.nome ?? "", required: true, maxLength: 120 }),
        el("label", {}, "Função", el("input", { name: "funcao", value: item?.funcao ?? "", required: true, maxLength: 60, list: "funcoes", placeholder: "Jogador, fisioterapeuta…" })),
        el("datalist", { id: "funcoes" }, ...FUNCOES.map((f) => el("option", { value: f }))),
        campo("Detalhe (opcional)", { name: "detalhe", value: item?.detalhe ?? "", maxLength: 120, placeholder: "Goleiro, camisa 1" }),
        ...campoImagem("Foto (opcional)", item?.foto),
        item?.foto ? marcar("Tirar a foto atual", { name: "semfoto" }) : null,
        el("p", { textContent: "Nome e foto ficam públicos. Cadastre só com autorização da pessoa ou, se for menor de idade, dos responsáveis." }),
        marcar("Mostrar no site", { name: "ativo", checked: item?.ativo ?? true }),
      ].filter(Boolean), async (f) => {
        const arquivo = f.arquivo.files[0];
        const foto = arquivo ? await enviarImagem(arquivo, "pessoas", 800) : f.semfoto?.checked ? "" : item?.foto ?? "";
        const dados = { nome: f.nome.value.trim(), funcao: f.funcao.value.trim(), detalhe: f.detalhe.value.trim(), foto, ativo: f.ativo.checked };
        if (item) ok(await banco.from("pessoas").update(dados).eq("id", item.id).select().single());
        else ok(await banco.from("pessoas").insert({ ...dados, modalidade_id: id, ordem: proxima(itens) }).select().single());
        if (item && item.foto !== foto) await apagarImagens([item.foto]);
      });
      return [
        el("div", {}, el("button", { type: "button", textContent: "Voltar às modalidades", onclick: () => mostrarAba("modalidades") })),
        el("div", { className: "cabeca" }, el("h2", { textContent: `Equipe de ${modalidade.nome}` }),
          el("button", { type: "button", className: "principal", textContent: "Nova pessoa", onclick: () => editar(null) })),
        el("p", { className: "ajuda", textContent: "Jogadores, comissão técnica, fisioterapeutas e quem mais fizer parte. Os patrocinadores da modalidade são marcados na aba Patrocinadores." }),
        itens.length
          ? el("ul", { className: "lista pessoas" }, ...itens.map((p, i) => el("li", { className: p.ativo ? "" : "oculto" },
              p.foto ? el("img", { src: p.foto, alt: "" }) : el("span", { className: "sem-foto", textContent: "Sem foto" }),
              el("div", {}, el("strong", { textContent: p.nome }), `${p.funcao}${p.detalhe ? `, ${p.detalhe}` : ""} `, selo(p)),
              acoes("pessoas", itens, i, { editar, pergunta: `Excluir ${p.nome} da equipe?`, antes: async (x) => [x.foto] }))))
          : el("p", { className: "vazio", textContent: "Ninguém cadastrado ainda. Toque em “Nova pessoa” para montar a equipe." }),
      ];
    },

    async contato() {
      const c = ok(await banco.from("configuracoes").select("*").single());
      const redes = { instagram: "Instagram", facebook: "Facebook", youtube: "YouTube", tiktok: "TikTok" };
      return [
        el("h2", { textContent: "Contato e redes" }),
        el("p", { className: "ajuda", textContent: "O WhatsApp recebe as mensagens do formulário do site. Rede sem link não aparece." }),
        el("form", {
          className: "formulario",
          onsubmit: (e) => {
            e.preventDefault();
            const f = e.currentTarget.elements;
            fazer(e.submitter, async () => {
              const dados = { whatsapp: telefone(f.whatsapp.value) };
              for (const r of Object.keys(redes)) dados[r] = linkValido(f[r].value).replace(/^http:/, "https:");
              ok(await banco.from("configuracoes").update(dados).eq("id", 1).select().single());
            }, "Contato atualizado");
          },
        },
          campo("WhatsApp com DDD", { name: "whatsapp", value: c.whatsapp, inputMode: "tel", placeholder: "(49) 99999-9999" }),
          ...Object.entries(redes).map(([n, t]) => campo(`Link do ${t}`, { name: n, value: c[n], inputMode: "url" })),
          el("button", { className: "principal", textContent: "Salvar contato" })),
      ];
    },
  };

  let abaAtual;
  let pedido = 0;
  async function mostrarAba(nome) {
    const equipe = /^equipe-(\d+)$/.exec(nome);
    if (!equipe && !["inicio", "noticias", "agenda", "barra", "patrocinadores", "modalidades", "contato", "conta"].includes(nome)) nome = "inicio";
    const mudou = nome !== abaAtual;
    abaAtual = nome;
    history.replaceState(null, "", `#${nome}`);
    document.querySelectorAll("[data-aba]").forEach((b) => {
      if (b.dataset.aba === (equipe ? "modalidades" : nome)) {
        b.setAttribute("aria-current", "page");
        b.scrollIntoView({ block: "nearest", inline: "center" });
      }
      else b.removeAttribute("aria-current");
    });
    const este = ++pedido;
    if (mudou) conteudo.replaceChildren(el("p", { textContent: "Carregando…" }));
    try {
      const partes = await (equipe ? abas.equipe(Number(equipe[1])) : abas[nome]());
      if (este === pedido) conteudo.replaceChildren(...partes);
    } catch (erro) {
      console.error(erro);
      if (este !== pedido) return;
      conteudo.replaceChildren(el("p", { className: "recado", textContent: explicar(erro) }),
        el("div", {}, el("button", { type: "button", textContent: "Tentar de novo", onclick: () => mostrarAba(nome) })));
    }
  }
  document.querySelectorAll("[data-aba]").forEach((b) => b.addEventListener("click", () => mostrarAba(b.dataset.aba)));

  abrir();
})();
