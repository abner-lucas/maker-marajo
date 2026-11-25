/**
 * Impressos do LabMaker Marajó — modelos em HTML que viram PDF.
 *
 *   impCalendarioMes(...)     → calendário do mês, A4 paisagem (quadro de avisos)
 *   impReservasEquipamento(...) → lista de reservas por equipamento, A4 retrato
 *   impTicket(...)            → ticket de uma reserva (enviado por e-mail em PDF)
 *   impFolhaTickets(...)      → 4 tickets por folha A4 com linhas de corte (quadro)
 *
 * Este arquivo só monta HTML (não usa serviços do Google), por isso roda igual no
 * Apps Script e na prévia local (apps-script/previa/gerar-previa.cjs).
 * Layout feito com tabelas e CSS simples para o conversor de PDF do Google.
 */

var IMP = {
  tinta: '#16130f',
  tinta2: '#4a443c',
  tinta3: '#8a8276',
  linha: '#e4ddd0',
  papel: '#fbf8f2',
  laranja: '#FF6B35',
  vermelho: '#E5484D',
  verde: '#23963C',
  azul: '#0092D6',
  roxo: '#7B4FA0',
  site: 'makermarajo.com',
  email: 'labmaker.breves@ifpa.edu.br',
};

var IMP_MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
var IMP_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
var IMP_SEMANA_LONGA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

/** Equipamentos: cor, nome curto e formatos de arquivo (mesma identidade do site) */
var IMP_EQUIPAMENTOS = [
  { chave: /sala/i, nome: 'Sala de aula', cor: IMP.tinta, formatos: '' },
  { chave: /impress|3d print|caneta/i, nome: 'Impressoras 3D', cor: IMP.laranja, formatos: '.STL · .3MF · .STEP · .OBJ' },
  { chave: /laser|cnc|cort/i, nome: 'Cortadora a laser', cor: IMP.vermelho, formatos: '.DXF · .SVG · .AI · .PDF vetor' },
  { chave: /scan/i, nome: 'Scanners 3D', cor: IMP.azul, formatos: '.OBJ · .STL · .PLY' },
  { chave: /rob|arena|soccer/i, nome: 'Robótica', cor: IMP.verde, formatos: '.INO · .CPP · .PY' },
  { chave: /arduino|eletr|esp32/i, nome: 'Arduino & eletrônica', cor: IMP.roxo, formatos: '.INO · .CPP · .H' },
];

function impEquip(alvo) {
  var a = String(alvo || '');
  for (var i = 0; i < IMP_EQUIPAMENTOS.length; i++) if (IMP_EQUIPAMENTOS[i].chave.test(a)) return IMP_EQUIPAMENTOS[i];
  return { nome: a || 'Outros', cor: IMP.tinta3, formatos: '' };
}

/* ---------- datas no horário de Belém (UTC-3, sem horário de verão) ---------- */
function impP(d) {
  var b = new Date(new Date(d).getTime() - 3 * 3600000);
  return { ano: b.getUTCFullYear(), mes: b.getUTCMonth(), dia: b.getUTCDate(), sem: b.getUTCDay(), h: b.getUTCHours(), m: b.getUTCMinutes() };
}
function imp2(n) { return (n < 10 ? '0' : '') + n; }
function impHora(d) { var p = impP(d); return imp2(p.h) + ':' + imp2(p.m); }
function impData(d) { var p = impP(d); return imp2(p.dia) + '/' + imp2(p.mes + 1) + '/' + p.ano; }
function impDataLonga(d) {
  var p = impP(d);
  return IMP_SEMANA_LONGA[p.sem] + ', ' + p.dia + ' de ' + IMP_MESES[p.mes].toLowerCase() + ' de ' + p.ano;
}
function impChave(d) { var p = impP(d); return p.ano + '-' + imp2(p.mes + 1) + '-' + imp2(p.dia); }
function impEsc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function impHoras(min) {
  var h = Math.floor(min / 60), m = min % 60;
  return h + 'h' + (m ? imp2(m) : '');
}

/* ---------- peças comuns ---------- */
function impCssBase(paisagem) {
  return (
    '@page{size:A4 ' + (paisagem ? 'landscape' : 'portrait') + ';margin:0}' +
    '*{box-sizing:border-box}' +
    'html,body{margin:0;padding:0;background:' + (paisagem ? IMP.papel : '#fff') + '}' +
    'body{font-family:"Hanken Grotesk",Arial,Helvetica,sans-serif;color:' + IMP.tinta + ';font-size:9pt;line-height:1.3;' +
    '-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    'table{border-collapse:collapse}' +
    '.rot{font-size:7pt;font-weight:bold;letter-spacing:1.6pt;text-transform:uppercase;color:' + IMP.laranja + '}' +
    '.mut{color:' + IMP.tinta3 + '}'
  );
}

/** Faixa geométrica inspirada na cerâmica marajoara (só blocos de cor: imprime em qualquer conversor) */
function impFaixa(n, altura) {
  var cores = [IMP.tinta, IMP.laranja, IMP.tinta, '#ffffff', IMP.laranja, IMP.tinta, '#ffffff', IMP.laranja];
  var tds = '';
  for (var i = 0; i < n; i++) tds += '<td style="background:' + cores[i % cores.length] + ';height:' + altura + '"></td>';
  return '<table style="width:100%;table-layout:fixed"><tr>' + tds + '</tr></table>';
}

function impQrBloco(qr, tamanho, legenda) {
  if (!qr) return '';
  return (
    '<table style="margin-left:auto"><tr><td style="text-align:center">' +
    '<img src="' + qr + '" style="width:' + tamanho + ';height:' + tamanho + ';display:block;margin:0 auto">' +
    (legenda ? '<div style="font-size:6.5pt;font-weight:bold;margin-top:1mm;letter-spacing:.4pt">' + legenda + '</div>' : '') +
    '</td></tr></table>'
  );
}

function impDocumento(titulo, css, corpo) {
  return '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>' + impEsc(titulo) +
    '</title><style>' + css + '</style></head><body>' + corpo + '</body></html>';
}

/* =====================================================================
 * 1. CALENDÁRIO DO MÊS — A4 paisagem
 * opts: { ano, mes (0-11), eventos:[{inicio,fim,alvo,servico,diaInteiro}], especiais:[{inicio,titulo,tipo}],
 *         qr (data URI), geradoEm (Date) }
 * ===================================================================== */
function impCalendarioMes(opts) {
  var ano = opts.ano, mes = opts.mes;
  var primeiro = new Date(Date.UTC(ano, mes, 1, 3)); // 00:00 em Belém
  var semIni = impP(primeiro).sem;
  var diasNoMes = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  var semanas = Math.ceil((semIni + diasNoMes) / 7);
  var alturaLinha = semanas === 6 ? 21 : 26; // mm

  // agrupa por dia
  var porDia = {}, especiais = {}, usados = {};
  (opts.eventos || []).forEach(function (e) {
    var k = impChave(e.inicio);
    (porDia[k] = porDia[k] || []).push(e);
    usados[impEquip(e.alvo).nome] = impEquip(e.alvo);
  });
  (opts.especiais || []).forEach(function (e) {
    if (e.tipo === 'comemorativa') return;
    especiais[impChave(e.inicio)] = e;
  });
  Object.keys(porDia).forEach(function (k) {
    porDia[k].sort(function (a, b) { return new Date(a.inicio) - new Date(b.inicio); });
  });
  var totalReservas = (opts.eventos || []).length;

  var css = impCssBase(true) +
    '.pg{width:297mm;height:200mm;padding:6mm 10mm 0;overflow:hidden;background:' + IMP.papel + '}' +
    '.mesNome{font-size:34pt;font-weight:bold;letter-spacing:-1pt;line-height:1}' +
    '.mesAno{font-size:34pt;font-weight:bold;letter-spacing:-1pt;line-height:1;color:' + IMP.laranja + '}' +
    '.passo td{font-size:7.5pt;padding:0.6mm 0;color:' + IMP.tinta2 + ';vertical-align:top}' +
    '.num{display:inline-block;width:4.2mm;height:4.2mm;line-height:4.2mm;border-radius:50%;background:' + IMP.tinta + ';color:#fff;text-align:center;font-size:6.5pt;font-weight:bold;margin-right:1.5mm}' +
    '.grade{width:100%;table-layout:fixed;background:#fff;border:0.4mm solid ' + IMP.tinta + '}' +
    '.grade th{background:' + IMP.tinta + ';color:#fff;font-size:7.5pt;letter-spacing:1.2pt;text-transform:uppercase;padding:1.6mm 0;font-weight:bold}' +
    '.grade td{border:0.2mm solid ' + IMP.linha + ';vertical-align:top;padding:1.2mm 1.4mm;height:' + alturaLinha + 'mm;overflow:hidden}' +
    '.dia{font-size:10pt;font-weight:bold}' +
    '.fds{background:#f6f2ea}' +
    '.fora{background:#efeae0}' +
    '.fer{background:#fdeeee}' +
    '.pf{background:#fff3ec}' +
    '.ferNome{font-size:6.3pt;font-weight:bold;line-height:1.15;margin-top:0.4mm}' +
    '.chip{margin-top:0.8mm;padding:0.5mm 1.2mm;font-size:6.4pt;line-height:1.2;border-left:1.1mm solid;background:#f7f4ee;overflow:hidden}' +
    '.chip div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.chip .fin{color:' + IMP.tinta2 + ';font-size:6pt}' +
    '.chip b{font-weight:bold}' +
    '.leg td{font-size:7pt;padding-right:4mm;white-space:nowrap}' +
    '.q{display:inline-block;width:2.6mm;height:2.6mm;margin-right:1.2mm;vertical-align:-0.3mm}';

  // cabeçalho
  var cab =
    '<table style="width:100%"><tr>' +
    '<td style="vertical-align:bottom;width:46%">' +
    '<div class="rot">Laboratório IFPA MAKER Marajó · Campus Breves</div>' +
    '<div style="margin-top:1.5mm"><span class="mesNome">' + IMP_MESES[mes] + '</span><span class="mesAno" style="margin-left:3mm">' + ano + '</span></div>' +
    '<div style="font-size:8.5pt;margin-top:1.2mm;color:' + IMP.tinta2 + '">Agenda do laboratório · ' + totalReservas +
    (totalReservas === 1 ? ' horário reservado' : ' horários reservados') + ' no mês</div>' +
    '</td>' +
    '<td style="vertical-align:bottom;width:34%;padding-left:6mm;border-left:0.3mm solid ' + IMP.linha + '">' +
    '<div class="rot" style="color:' + IMP.tinta + '">Como reservar</div>' +
    '<table class="passo" style="margin-top:1mm">' +
    '<tr><td><span class="num">1</span></td><td>Acesse <b>' + IMP.site + '/agendamento</b></td></tr>' +
    '<tr><td><span class="num">2</span></td><td>Escolha o espaço ou equipamento, o dia e o horário livre</td></tr>' +
    '<tr><td><span class="num">3</span></td><td>Receba o <b>ticket da reserva</b> no seu e-mail</td></tr>' +
    '</table></td>' +
    '<td style="vertical-align:bottom;width:20%">' + impQrBloco(opts.qr, '24mm', 'RESERVE PELO SITE') + '</td>' +
    '</tr></table>';

  // grade
  var linhas = '';
  var dia = 1 - semIni;
  for (var s = 0; s < semanas; s++) {
    linhas += '<tr>';
    for (var c = 0; c < 7; c++, dia++) {
      if (dia < 1 || dia > diasNoMes) { linhas += '<td class="fora"></td>'; continue; }
      var k = ano + '-' + imp2(mes + 1) + '-' + imp2(dia);
      var esp = especiais[k];
      var cls = esp ? (esp.tipo === 'feriado' ? 'fer' : 'pf') : (c === 0 || c === 6 ? 'fds' : '');
      var corEsp = esp ? (esp.tipo === 'feriado' ? IMP.vermelho : IMP.laranja) : IMP.tinta;
      var conteudo = '<div class="dia" style="color:' + corEsp + '">' + dia + '</div>';
      if (esp) conteudo += '<div class="ferNome" style="color:' + corEsp + '">' + impEsc(esp.titulo) + '</div>';
      var lista = porDia[k] || [];
      var max = esp || semanas === 6 ? 2 : 3;
      lista.slice(0, max).forEach(function (e) {
        var eq = impEquip(e.alvo);
        conteudo += '<div class="chip" style="border-left-color:' + eq.cor + '"><div><b>' +
          (e.diaInteiro ? 'Dia todo' : impHora(e.inicio) + '–' + impHora(e.fim)) + '</b> ' + impEsc(eq.nome) + '</div>' +
          (e.servico && lista.length < 3 ? '<div class="fin">' + impEsc(e.servico) + '</div>' : '') + '</div>';
      });
      if (lista.length > max) conteudo += '<div style="font-size:6.3pt;font-weight:bold;margin-top:0.6mm" class="mut">+ ' + (lista.length - max) + ' reserva(s)</div>';
      linhas += '<td class="' + cls + '">' + conteudo + '</td>';
    }
    linhas += '</tr>';
  }
  var grade = '<table class="grade" style="margin-top:4mm"><tr>' +
    IMP_SEMANA.map(function (d) { return '<th>' + d + '</th>'; }).join('') + '</tr>' + linhas + '</table>';

  // legenda
  var itens = Object.keys(usados).map(function (n) {
    return '<td><span class="q" style="background:' + usados[n].cor + '"></span>' + impEsc(n) + '</td>';
  }).join('');
  var leg =
    '<table style="width:100%;margin-top:2.5mm"><tr><td style="vertical-align:middle">' +
    '<table class="leg"><tr>' + itens +
    '<td><span class="q" style="background:#fdeeee;border:0.3mm solid ' + IMP.vermelho + '"></span>Feriado</td>' +
    '<td><span class="q" style="background:#fff3ec;border:0.3mm solid ' + IMP.laranja + '"></span>Ponto facultativo</td>' +
    '</tr></table></td>' +
    '<td style="text-align:right;font-size:6.5pt;vertical-align:middle" class="mut">Gerado automaticamente da agenda oficial · ' +
    (opts.geradoEm ? impData(opts.geradoEm) + ' às ' + impHora(opts.geradoEm) : '') + '</td></tr></table>';

  var corpo = '<div style="width:297mm;height:205mm;overflow:hidden;page-break-inside:avoid">' + impFaixa(48, '2.2mm') + '<div class="pg">' + cab + grade + leg + '</div></div>';
  return impDocumento('Calendário ' + IMP_MESES[mes] + ' ' + ano + ' — LabMaker', css, corpo);
}

/* =====================================================================
 * 2. RESERVAS POR EQUIPAMENTO — A4 retrato
 * opts: { titulo (ex.: 'Novembro de 2026'), eventos:[{inicio,fim,alvo,servico,nome,vinculo,codigo}], geradoEm }
 * ===================================================================== */
function impReservasEquipamento(opts) {
  var grupos = {}, ordem = [];
  var minutos = 0, codigos = {};
  (opts.eventos || []).slice().sort(function (a, b) { return new Date(a.inicio) - new Date(b.inicio); }).forEach(function (e) {
    var eq = impEquip(e.alvo);
    if (!grupos[eq.nome]) { grupos[eq.nome] = { eq: eq, itens: [] }; ordem.push(eq.nome); }
    grupos[eq.nome].itens.push(e);
    minutos += Math.round((new Date(e.fim) - new Date(e.inicio)) / 60000);
    codigos[e.codigo || e.inicio] = 1;
  });
  var total = (opts.eventos || []).length;

  var css = impCssBase(false) +
    '.pg{width:210mm;padding:9mm 12mm 10mm}' +
    '.titulo{font-size:22pt;font-weight:bold;letter-spacing:-0.6pt;line-height:1.05}' +
    '.resumo{width:100%;table-layout:fixed;margin-top:5mm}' +
    '.resumo td{border-top:0.6mm solid ' + IMP.tinta + ';padding:2mm 3mm 0 0;vertical-align:top}' +
    '.n{font-size:20pt;font-weight:bold;line-height:1}' +
    '.nl{font-size:7pt;color:' + IMP.tinta3 + ';margin-top:0.8mm}' +
    '.grupo{width:100%;margin-top:6mm;page-break-inside:auto}' +
    '.gcab td{padding:2mm 3mm;color:#fff;font-weight:bold}' +
    '.lista{width:100%;table-layout:fixed}' +
    '.lista th{font-size:6.6pt;text-transform:uppercase;letter-spacing:1pt;text-align:left;padding:1.6mm 2mm;color:' + IMP.tinta3 + ';border-bottom:0.3mm solid ' + IMP.tinta + '}' +
    '.lista td{font-size:8pt;padding:1.6mm 2mm;border-bottom:0.2mm solid ' + IMP.linha + ';vertical-align:top}' +
    '.lista tr{page-break-inside:avoid}' +
    '.lista thead{display:table-header-group}' +
    '.zebra td{background:#faf7f1}' +
    '.visto{display:inline-block;width:4mm;height:4mm;border:0.3mm solid ' + IMP.tinta3 + '}' +
    '.cod{font-family:"Courier New",monospace;font-size:7pt;color:' + IMP.tinta3 + '}';

  var cab =
    '<table style="width:100%"><tr><td style="vertical-align:bottom">' +
    '<div class="rot">Laboratório IFPA MAKER Marajó · Reservas por equipamento</div>' +
    '<div class="titulo" style="margin-top:1.5mm">' + impEsc(opts.titulo) + '</div>' +
    '</td><td style="vertical-align:bottom;text-align:right;font-size:7pt" class="mut">' + IMP.site + '<br>' + IMP.email + '</td></tr></table>' +
    '<table class="resumo"><tr>' +
    '<td><div class="n">' + total + '</div><div class="nl">encontros reservados</div></td>' +
    '<td><div class="n">' + Object.keys(codigos).length + '</div><div class="nl">reservas (tickets)</div></td>' +
    '<td><div class="n">' + impHoras(minutos) + '</div><div class="nl">de uso do laboratório</div></td>' +
    '<td><div class="n">' + ordem.length + '</div><div class="nl">espaços / equipamentos</div></td>' +
    '</tr></table>';

  var corpo = '';
  if (!total) corpo = '<p style="margin-top:10mm;font-size:11pt" class="mut">Nenhuma reserva neste período.</p>';
  ordem.forEach(function (nome) {
    var g = grupos[nome];
    var linhas = g.itens.map(function (e, i) {
      return '<tr class="' + (i % 2 ? 'zebra' : '') + '">' +
        '<td><b>' + impData(e.inicio).slice(0, 5) + '</b> <span class="mut">' + IMP_SEMANA[impP(e.inicio).sem] + '</span></td>' +
        '<td>' + (e.diaInteiro ? 'Dia todo' : impHora(e.inicio) + '–' + impHora(e.fim)) + '</td>' +
        '<td><b>' + impEsc(e.nome || '—') + '</b>' + (e.vinculo ? '<br><span class="mut">' + impEsc(e.vinculo) + '</span>' : '') + '</td>' +
        '<td>' + impEsc(e.servico || '—') + (e.codigo ? '<br><span class="cod">' + impEsc(e.codigo) + '</span>' : '') + '</td>' +
        '<td style="text-align:center"><span class="visto"></span></td>' +
        '</tr>';
    }).join('');
    corpo +=
      '<table class="grupo"><tr class="gcab"><td style="background:' + g.eq.cor + '">' + impEsc(nome) +
      (g.eq.formatos ? ' <span style="font-weight:normal;font-size:7pt;opacity:.85">· ' + g.eq.formatos + '</span>' : '') +
      '</td><td style="background:' + g.eq.cor + ';text-align:right;font-size:8pt">' + g.itens.length +
      (g.itens.length === 1 ? ' encontro' : ' encontros') + '</td></tr></table>' +
      '<table class="lista"><colgroup><col style="width:17%"><col style="width:15%"><col style="width:30%"><col style="width:30%"><col style="width:8%"></colgroup>' +
      '<thead><tr><th>Data</th><th>Horário</th><th>Responsável</th><th>Finalidade</th><th style="text-align:center">Visto</th></tr></thead>' +
      '<tbody>' + linhas + '</tbody></table>';
  });

  var rodape = '<div style="margin-top:8mm;padding-top:2mm;border-top:0.3mm solid ' + IMP.linha + ';font-size:6.8pt" class="mut">' +
    'Lista gerada automaticamente da agenda oficial do LabMaker' +
    (opts.geradoEm ? ' em ' + impData(opts.geradoEm) + ' às ' + impHora(opts.geradoEm) : '') +
    '. Uso interno da equipe.</div>';

  return impDocumento('Reservas ' + opts.titulo + ' — LabMaker', css,
    impFaixa(36, '2mm') + '<div class="pg">' + cab + corpo + rodape + '</div>');
}

/* =====================================================================
 * 3. TICKET DE RESERVA
 * r: { codigo, alvo, servico, nome, vinculo, email, inicio, fim, repeticao (texto opcional),
 *      encontros (nº), descricao }
 * ===================================================================== */
function impCssTicket() {
  return '.tk{width:100%;table-layout:fixed;border:0.4mm solid ' + IMP.tinta + ';background:#fff}' +
    '.tk td{vertical-align:top}' +
    '.toco{color:#fff;padding:5mm 4mm;text-align:center}' +
    '.tocoDia{font-size:30pt;font-weight:bold;line-height:1}' +
    '.tocoMes{font-size:9pt;font-weight:bold;letter-spacing:2pt;text-transform:uppercase;margin-top:1mm}' +
    '.tocoHora{font-size:11pt;font-weight:bold;margin-top:4mm;padding-top:3mm;border-top:0.3mm solid rgba(255,255,255,.5)}' +
    '.picote{border-left:0.6mm dashed ' + IMP.tinta + ';width:0}' +
    '.corpo{padding:4.5mm 5mm 4mm}' +
    '.campo{font-size:6.4pt;font-weight:bold;letter-spacing:1.2pt;text-transform:uppercase;color:' + IMP.tinta3 + '}' +
    '.valor{font-size:10pt;font-weight:bold;margin-top:0.5mm;margin-bottom:2.6mm}' +
    '.selo{display:inline-block;border:0.5mm solid ' + IMP.verde + ';color:' + IMP.verde + ';font-size:7.5pt;font-weight:bold;letter-spacing:1.5pt;padding:0.8mm 2mm}' +
    '.codigo{font-family:"Courier New",monospace;font-size:9pt;font-weight:bold;letter-spacing:1pt}';
}

function impTicketHtml(r, qr, compacto) {
  var eq = impEquip(r.alvo);
  var p = impP(r.inicio);
  var quando = r.repeticao ? impEsc(r.repeticao) : impEsc(impDataLonga(r.inicio));
  var tam = compacto ? '17mm' : '24mm';
  return (
    '<table class="tk"><colgroup><col style="width:' + (compacto ? '27%' : '24%') + '"><col style="width:0"><col></colgroup><tr>' +
    '<td class="toco" style="background:' + eq.cor + '">' +
    '<div style="font-size:6.5pt;font-weight:bold;letter-spacing:1.5pt">TICKET</div>' +
    '<div class="tocoDia" style="margin-top:3mm">' + imp2(p.dia) + '</div>' +
    '<div class="tocoMes">' + IMP_MESES[p.mes].slice(0, 3) + ' ' + p.ano + '</div>' +
    '<div class="tocoHora">' + (r.diaInteiro ? 'Dia todo' : impHora(r.inicio) + '<br>' + impHora(r.fim)) + '</div>' +
    (r.encontros > 1 ? '<div style="font-size:7pt;margin-top:3mm">' + r.encontros + ' encontros</div>' : '') +
    '</td>' +
    '<td class="picote"></td>' +
    '<td class="corpo">' +
    '<table style="width:100%"><tr><td>' +
    '<div class="rot">Ticket de reserva · LabMaker Marajó</div>' +
    '<div style="font-size:' + (compacto ? '13pt' : '17pt') + ';font-weight:bold;letter-spacing:-0.4pt;margin-top:1mm;line-height:1.1">' + impEsc(r.alvo) + '</div>' +
    '</td><td style="text-align:right;width:28mm"><span class="selo">CONFIRMADA</span></td></tr></table>' +
    '<table style="width:100%;margin-top:3.5mm;table-layout:fixed"><tr>' +
    '<td><div class="campo">Quando</div><div class="valor" style="text-transform:none">' + quando + '</div>' +
    '<div class="campo">Responsável</div><div class="valor">' + impEsc(r.nome) +
    (r.vinculo ? ' <span style="font-weight:normal;font-size:8pt" class="mut">· ' + impEsc(r.vinculo) + '</span>' : '') + '</div>' +
    '<div class="campo">Finalidade</div><div class="valor" style="font-size:9pt">' + impEsc(r.servico) + '</div>' +
    '</td>' +
    '<td style="width:' + (compacto ? '20mm' : '28mm') + ';text-align:right">' + impQrBloco(qr, tam, compacto ? '' : 'AGENDA') + '</td>' +
    '</tr></table>' +
    '<table style="width:100%;border-top:0.3mm solid ' + IMP.linha + '"><tr>' +
    '<td style="padding-top:2mm"><span class="campo">Código</span> <span class="codigo">' + impEsc(r.codigo) + '</span></td>' +
    '<td style="padding-top:2mm;text-align:right;font-size:7pt" class="mut">' +
    (eq.formatos ? 'Arquivos: ' + eq.formatos : IMP.site) + '</td></tr></table>' +
    '</td></tr></table>'
  );
}

function impTicket(r, qr) {
  var css = impCssBase(false) + impCssTicket() +
    '.pg{width:210mm;padding:14mm 16mm}' +
    '.corte{border:0.4mm dashed ' + IMP.tinta3 + ';padding:5mm}' +
    '.reg td{font-size:8.5pt;padding:1.5mm 0;vertical-align:top;color:' + IMP.tinta2 + '}';
  var corpo =
    impFaixa(36, '2mm') +
    '<div class="pg">' +
    '<table style="width:100%"><tr><td><div class="rot">Laboratório IFPA MAKER Marajó · Campus Breves</div>' +
    '<div style="font-size:20pt;font-weight:bold;letter-spacing:-0.5pt;margin-top:1mm">Sua reserva está confirmada</div>' +
    '<div style="font-size:9.5pt;margin-top:1.5mm;color:' + IMP.tinta2 + '">Apresente este ticket na entrada do laboratório (impresso ou no celular).</div>' +
    '</td></tr></table>' +
    '<div class="corte" style="margin-top:7mm">' + impTicketHtml(r, qr, false) + '</div>' +
    '<div style="font-size:6.5pt;margin-top:1mm;text-align:right" class="mut">✂ recorte na linha tracejada para fixar no quadro</div>' +
    '<table style="width:100%;margin-top:9mm;table-layout:fixed"><tr>' +
    '<td style="vertical-align:top;padding-right:8mm">' +
    '<div class="rot" style="color:' + IMP.tinta + '">Antes de ir</div>' +
    '<table class="reg" style="margin-top:2mm">' +
    '<tr><td style="width:6mm"><b>1</b></td><td>Chegue 10 minutos antes do horário reservado.</td></tr>' +
    '<tr><td><b>2</b></td><td>Traga seus arquivos prontos' + (impEquip(r.alvo).formatos ? ' (' + impEquip(r.alvo).formatos + ')' : '') + ' em pendrive ou na nuvem.</td></tr>' +
    '<tr><td><b>3</b></td><td>Use sapato fechado e prenda o cabelo perto das máquinas.</td></tr>' +
    '<tr><td><b>4</b></td><td>Não pode vir? Avise respondendo o e-mail da reserva para liberar o horário.</td></tr>' +
    '</table></td>' +
    '<td style="vertical-align:top;width:62mm;border-left:0.3mm solid ' + IMP.linha + ';padding-left:6mm">' +
    '<div class="rot" style="color:' + IMP.tinta + '">Contato</div>' +
    '<div style="font-size:8.5pt;margin-top:2mm;line-height:1.6;color:' + IMP.tinta2 + '">' + IMP.email + '<br>' + IMP.site + '<br>IFPA Campus Breves — PA</div>' +
    '</td></tr></table>' +
    '</div>';
  return impDocumento('Ticket ' + r.codigo + ' — LabMaker', css, corpo);
}

/* =====================================================================
 * 4. FOLHA DE TICKETS — 4 por A4, com linhas de corte (para o quadro)
 * ===================================================================== */
function impFolhaTickets(lista, qr, titulo) {
  var css = impCssBase(false) + impCssTicket() +
    '.pg{width:210mm;padding:8mm 7mm 6mm}' +
    '.celula{padding:3.5mm;border:0.3mm dashed ' + IMP.tinta3 + '}' +
    '.tk .valor{font-size:8.5pt;margin-bottom:1.8mm}' +
    '.tk .tocoDia{font-size:24pt}';
  var paginas = [];
  for (var i = 0; i < lista.length; i += 4) paginas.push(lista.slice(i, i + 4));
  if (!paginas.length) paginas.push([]);
  var corpo = paginas.map(function (grupo, ip) {
    var celulas = grupo.map(function (r) { return '<tr><td class="celula">' + impTicketHtml(r, qr, true) + '</td></tr>'; }).join('');
    return '<div class="pg" style="' + (ip ? 'page-break-before:always' : '') + '">' +
      '<table style="width:100%;margin-bottom:3mm"><tr><td><span class="rot">Tickets da semana · ' + impEsc(titulo || '') + '</span></td>' +
      '<td style="text-align:right;font-size:6.5pt" class="mut">✂ recorte nas linhas tracejadas · folha ' + (ip + 1) + ' de ' + paginas.length + '</td></tr></table>' +
      (grupo.length ? '<table style="width:100%;border-collapse:collapse">' + celulas + '</table>'
        : '<p class="mut" style="font-size:11pt">Nenhuma reserva nesta semana.</p>') +
      '</div>';
  }).join('');
  return impDocumento('Tickets ' + (titulo || '') + ' — LabMaker', css, corpo);
}

/* =====================================================================
 * 5. E-MAIL DA RESERVA (corpo em HTML; o ticket vai em PDF anexo)
 * ===================================================================== */
function impEmailTicket(r) {
  var eq = impEquip(r.alvo);
  var quando = r.repeticao ? r.repeticao + ' (' + r.encontros + ' encontros, a partir de ' + impData(r.inicio) + ')' : impDataLonga(r.inicio);
  var linha = function (rot, val) {
    return '<tr><td style="padding:6px 0;color:' + IMP.tinta3 + ';font-size:12px;width:110px;vertical-align:top">' + rot +
      '</td><td style="padding:6px 0;font-size:14px;font-weight:bold;color:' + IMP.tinta + '">' + val + '</td></tr>';
  };
  return (
    '<div style="background:' + IMP.papel + ';padding:24px 12px;font-family:Arial,Helvetica,sans-serif">' +
    '<table style="max-width:560px;width:100%;margin:0 auto;background:#fff;border:1px solid ' + IMP.linha + ';border-collapse:collapse">' +
    '<tr><td style="background:' + eq.cor + ';height:6px;font-size:0">&nbsp;</td></tr>' +
    '<tr><td style="padding:26px 28px 8px">' +
    '<div style="font-size:11px;font-weight:bold;letter-spacing:2px;color:' + IMP.laranja + '">LABMAKER MARAJÓ · IFPA BREVES</div>' +
    '<div style="font-size:24px;font-weight:bold;color:' + IMP.tinta + ';margin-top:6px">Reserva confirmada ✔</div>' +
    '<div style="font-size:14px;color:' + IMP.tinta2 + ';margin-top:8px;line-height:1.5">Olá, ' + impEsc(String(r.nome || '').split(' ')[0]) +
    '! Sua reserva no laboratório foi registrada. O <b>ticket em PDF</b> está anexado: leve impresso ou mostre no celular.</div>' +
    '</td></tr>' +
    '<tr><td style="padding:8px 28px 4px"><table style="width:100%;border-collapse:collapse;border-top:1px solid ' + IMP.linha + '">' +
    linha('Espaço', impEsc(r.alvo)) +
    linha('Quando', impEsc(quando)) +
    linha('Horário', r.diaInteiro ? 'Dia todo' : impHora(r.inicio) + ' às ' + impHora(r.fim)) +
    linha('Finalidade', impEsc(r.servico)) +
    linha('Código', '<span style="font-family:Courier New,monospace;letter-spacing:1px">' + impEsc(r.codigo) + '</span>') +
    '</table></td></tr>' +
    '<tr><td style="padding:14px 28px 26px;font-size:12.5px;color:' + IMP.tinta3 + ';line-height:1.6">' +
    'Não pode ir? Responda este e-mail para liberar o horário.<br>' +
    '<a href="https://' + IMP.site + '/agenda-mensal" style="color:' + IMP.laranja + ';font-weight:bold">Ver a agenda do laboratório</a> · ' + IMP.email +
    '</td></tr></table></div>'
  );
}

/* =====================================================================
 * 6. FERIADOS DE QUALQUER ANO (calculados, sem depender de serviço externo)
 * Nacionais (Lei 662/1949 e alterações), estadual do Pará e pontos facultativos usuais.
 * Para incluir feriados municipais de Breves ou recessos, acrescente em IMP_FERIADOS_FIXOS.
 * ===================================================================== */
var IMP_FERIADOS_FIXOS = [
  ['01-01', 'Ano Novo', 'feriado'],
  ['04-21', 'Tiradentes', 'feriado'],
  ['05-01', 'Dia do Trabalho', 'feriado'],
  ['08-15', 'Adesão do Pará à Independência', 'feriado'],
  ['09-07', 'Independência do Brasil', 'feriado'],
  ['10-12', 'Nossa Senhora Aparecida', 'feriado'],
  ['10-28', 'Dia do Servidor Público', 'ponto-facultativo'],
  ['11-02', 'Finados', 'feriado'],
  ['11-15', 'Proclamação da República', 'feriado'],
  ['11-20', 'Dia da Consciência Negra', 'feriado'],
  ['12-24', 'Véspera de Natal (após 14h)', 'ponto-facultativo'],
  ['12-25', 'Natal', 'feriado'],
  ['12-31', 'Véspera de Ano Novo (após 14h)', 'ponto-facultativo'],
];
/** [dias a partir da Páscoa, nome, tipo] */
var IMP_FERIADOS_PASCOA = [
  [-48, 'Carnaval', 'ponto-facultativo'],
  [-47, 'Carnaval', 'ponto-facultativo'],
  [-46, 'Quarta-feira de Cinzas (até 14h)', 'ponto-facultativo'],
  [-2, 'Paixão de Cristo', 'feriado'],
  [60, 'Corpus Christi', 'ponto-facultativo'],
];

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher) → [mês 0-11, dia] */
function impPascoa(ano) {
  var a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4;
  var f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  var i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  var mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return [mes - 1, dia];
}

/** Feriados e pontos facultativos entre duas datas: [{inicio, titulo, tipo}] */
function impFeriados(de, ate) {
  var lista = [];
  for (var ano = impP(de).ano; ano <= impP(ate).ano; ano++) {
    IMP_FERIADOS_FIXOS.forEach(function (f) {
      var md = f[0].split('-');
      lista.push({ inicio: new Date(Date.UTC(ano, Number(md[0]) - 1, Number(md[1]), 3)), titulo: f[1], tipo: f[2] });
    });
    var p = impPascoa(ano);
    IMP_FERIADOS_PASCOA.forEach(function (f) {
      lista.push({ inicio: new Date(Date.UTC(ano, p[0], p[1] + f[0], 3)), titulo: f[1], tipo: f[2] });
    });
  }
  return lista.filter(function (e) { return e.inicio >= de && e.inicio < ate; });
}
