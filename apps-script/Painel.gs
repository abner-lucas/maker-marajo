/**
 * Painel de impressos — página privada para gerar os PDFs do quadro de avisos.
 *
 *   Endereço: URL do app da Web + ?acao=painel   (ex.: .../exec?acao=painel)
 *   Só abre logado no Google com uma das contas de PERMITIDOS (o Google confere o login).
 *
 * Em poucos cliques: escolha o mês → "Gerar" → "Abrir PDF" → Imprimir.
 * Os arquivos também ficam na pasta do Drive "LabMaker · Impressos".
 */

const PERMITIDOS = ['labmaker.breves@ifpa.edu.br', 'abner.lucas@ifpa.edu.br'];

function usuarioPermitido() {
  let email = '';
  tentar(function () { email = String(Session.getActiveUser().getEmail() || '').toLowerCase(); });
  return PERMITIDOS.indexOf(email) >= 0 ? email : '';
}

function paginaPainel() {
  const email = usuarioPermitido();
  if (!email) {
    return HtmlService.createHtmlOutput(
      '<div style="font-family:Arial;padding:40px;max-width:520px">' +
      '<h2>Acesso restrito</h2><p>Este painel é só para a equipe do LabMaker. Entre no Google com a conta ' +
      '<b>labmaker.breves@ifpa.edu.br</b> (ou outra conta autorizada) e abra o link de novo.</p>' +
      '<p style="color:#888;font-size:13px">Se estiver com várias contas Google abertas no navegador, use uma janela anônima ' +
      'e entre só com a conta do laboratório.</p></div>'
    ).setTitle('Painel de impressos · LabMaker');
  }
  const t = HtmlService.createTemplate(PAINEL_HTML);
  t.email = email;
  const h = impP(new Date());
  t.mesAtual = h.ano + '-' + imp2(h.mes + 1);
  t.hoje = impChave(new Date());
  t.pasta = pastaRaiz().getUrl();
  t.automatico = ScriptApp.getProjectTriggers().some(function (g) { return g.getHandlerFunction() === 'atualizarImpressos'; });
  return t.evaluate().setTitle('Painel de impressos · LabMaker').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Chamado pelo painel (google.script.run). Funciona para qualquer mês/ano.
 * tipo: calendario | reservas | tickets · mesTexto: 'AAAA-MM' · diaTexto: 'AAAA-MM-DD' (semana dos tickets)
 */
function painelGerar(tipo, mesTexto, diaTexto) {
  if (!usuarioPermitido()) throw new Error('Acesso restrito.');
  const m = String(mesTexto || '').match(/^(\d{4})-(\d{2})$/);
  const hoje = impP(new Date());
  const ano = m ? Number(m[1]) : hoje.ano;
  const mes = m ? Number(m[2]) - 1 : hoje.mes;
  let arquivo;
  if (tipo === 'tickets') {
    const dm = String(diaTexto || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    arquivo = gerarTicketsDaSemana(dm ? new Date(Date.UTC(Number(dm[1]), Number(dm[2]) - 1, Number(dm[3]), 15)) : new Date());
  } else {
    const docs = documentosDoMes(ano, mes);
    const nomeMes = IMP_MESES[mes] + ' ' + ano;
    const pasta = pastaDoMes(ano, mes);
    arquivo = tipo === 'reservas'
      ? salvarNaPasta(pasta, pdfDe(docs.reservas, 'Reservas por equipamento ' + nomeMes))
      : salvarNaPasta(pasta, pdfDe(docs.calendario, 'Calendário ' + nomeMes));
  }
  return { nome: arquivo.getName(), url: arquivo.getUrl(), em: impHora(new Date()) };
}

function painelAtivarAutomatico() {
  if (!usuarioPermitido()) throw new Error('Acesso restrito.');
  instalarAutomacao();
  return true;
}

const PAINEL_HTML = `<!DOCTYPE html>
<html lang="pt-BR"><head><base target="_top"><meta charset="utf-8">
<style>
  *{box-sizing:border-box}
  body{margin:0;font-family:Arial,Helvetica,sans-serif;background:#fbf8f2;color:#16130f}
  .faixa{height:8px;background:repeating-linear-gradient(90deg,#16130f 0 22px,#FF6B35 22px 44px,#16130f 44px 66px,#fff 66px 88px)}
  main{max-width:760px;margin:0 auto;padding:28px 18px 60px}
  .rot{font-size:11px;font-weight:bold;letter-spacing:2px;color:#FF6B35;text-transform:uppercase}
  h1{font-size:30px;margin:6px 0 4px;letter-spacing:-.5px}
  .sub{color:#4a443c;font-size:14px;margin:0}
  .mes{margin:26px 0 8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  input[type=month],input[type=date]{font:bold 15px Arial;padding:9px 12px;border:1px solid #d8cfbf;border-radius:10px;background:#fff;color:#16130f}
  .seta{background:#fff;color:#16130f;border:1px solid #d8cfbf;padding:9px 13px}
  .seta:hover{background:#16130f;color:#fff}
  .semana{display:flex;gap:6px;align-items:center;font-size:12px;color:#4a443c;margin:-4px 0 12px}
  .semana input{font-size:13px;padding:6px 8px}
  .cartoes{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;margin-top:14px}
  .c{background:#fff;border:1px solid #e4ddd0;border-radius:16px;padding:18px;display:flex;flex-direction:column}
  .c h2{font-size:17px;margin:10px 0 4px}
  .c p{font-size:13px;color:#8a8276;margin:0 0 14px;flex:1}
  .tag{align-self:flex-start;display:inline-block;font-size:11px;font-weight:bold;padding:3px 8px;border-radius:99px;color:#fff}
  button,.abrir{font:bold 14px Arial;border:0;border-radius:10px;padding:11px 14px;cursor:pointer;text-align:center;text-decoration:none}
  button{background:#16130f;color:#fff}
  button:hover{background:#FF6B35}
  button:disabled{opacity:.5;cursor:wait}
  .abrir{display:none;margin-top:8px;background:#FF6B35;color:#fff}
  .ok{font-size:12px;color:#23963C;margin-top:6px;min-height:14px}
  .rodape{margin-top:26px;padding-top:16px;border-top:1px solid #e4ddd0;font-size:13px;color:#4a443c;display:flex;gap:12px;flex-wrap:wrap;align-items:center}
  .rodape button{background:#fff;color:#16130f;border:1px solid #d8cfbf}
  .rodape button:hover{background:#16130f;color:#fff}
</style></head>
<body><div class="faixa"></div><main>
  <div class="rot">LabMaker Marajó · Quadro de avisos</div>
  <h1>Painel de impressos</h1>
  <p class="sub">Gera os PDFs com os dados atualizados da agenda agora. Conectado como <b><?= email ?></b>.</p>

  <div class="mes"><label for="mes"><b>Mês:</b></label>
    <button class="seta" type="button" onclick="mudarMes(-1)" aria-label="Mês anterior">‹</button>
    <input type="month" id="mes" value="<?= mesAtual ?>" min="2020-01" required>
    <button class="seta" type="button" onclick="mudarMes(1)" aria-label="Próximo mês">›</button>
    <button class="seta" type="button" onclick="document.getElementById('mes').value='<?= mesAtual ?>'">Mês atual</button>
  </div>
  <p class="sub" style="font-size:12.5px;color:#8a8276">Qualquer mês e ano: os PDFs são gerados na hora com os dados da agenda.</p>

  <div class="cartoes">
    <div class="c"><span class="tag" style="background:#FF6B35">A4 deitado</span><h2>Calendário do mês</h2>
      <p>Para o quadro de cortiça: reservas por dia, feriados e QR code para reservar.</p>
      <button onclick="gerar('calendario',this)">Gerar calendário</button><a class="abrir" target="_blank">Abrir PDF para imprimir</a><div class="ok"></div></div>
    <div class="c"><span class="tag" style="background:#16130f">A4 em pé</span><h2>Reservas por equipamento</h2>
      <p>Lista interna com responsáveis, finalidade e espaço para o visto de presença.</p>
      <button onclick="gerar('reservas',this)">Gerar lista</button><a class="abrir" target="_blank">Abrir PDF para imprimir</a><div class="ok"></div></div>
    <div class="c"><span class="tag" style="background:#23963C">4 por folha</span><h2>Tickets da semana</h2>
      <p>Tickets da semana escolhida (segunda a domingo) com linhas de corte para o quadro.</p>
      <label class="semana">Semana do dia <input type="date" id="dia" value="<?= hoje ?>"></label>
      <button onclick="gerar('tickets',this)">Gerar tickets</button><a class="abrir" target="_blank">Abrir PDF para imprimir</a><div class="ok"></div></div>
  </div>

  <div class="rodape">
    <a href="<?= pasta ?>" target="_blank"><button type="button">Abrir pasta no Drive</button></a>
    <? if (automatico) { ?><span>✔ Atualização automática ligada (todo dia às 6h; e-mail no dia 1º).</span>
    <? } else { ?><button onclick="ativar(this)">Ligar atualização automática</button><span id="auto"></span><? } ?>
  </div>
</main>
<script>
  function gerar(tipo, botao) {
    var card = botao.parentNode, link = card.querySelector('.abrir'), ok = card.querySelector('.ok');
    botao.disabled = true; botao.textContent = 'Gerando…'; link.style.display = 'none'; ok.textContent = '';
    google.script.run
      .withSuccessHandler(function (r) {
        botao.disabled = false; botao.textContent = 'Gerar de novo';
        link.href = r.url; link.style.display = 'block'; ok.textContent = 'Atualizado às ' + r.em + ' · ' + r.nome;
      })
      .withFailureHandler(function (e) {
        botao.disabled = false; botao.textContent = 'Tentar de novo'; ok.style.color = '#E5484D'; ok.textContent = e.message;
      })
      .painelGerar(tipo, document.getElementById('mes').value, document.getElementById('dia').value);
  }
  function mudarMes(n) {
    var c = document.getElementById('mes'), p = (c.value || '<?= mesAtual ?>').split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1 + n, 1);
    c.value = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2);
  }
  function ativar(b) {
    b.disabled = true; b.textContent = 'Ligando…';
    google.script.run.withSuccessHandler(function () { b.style.display = 'none'; document.getElementById('auto').textContent = '✔ Atualização automática ligada.'; })
      .withFailureHandler(function (e) { b.disabled = false; b.textContent = 'Ligar atualização automática'; alert(e.message); })
      .painelAtivarAutomatico();
  }
</script></body></html>`;
