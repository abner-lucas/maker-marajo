/**
 * Automação dos impressos do LabMaker (usa os modelos de Impressos.gs).
 *
 * O que acontece sozinho depois de rodar instalarAutomacao() uma vez:
 *   - a cada reserva feita no site: ticket em PDF por e-mail para quem reservou,
 *     com cópia para labmaker.breves@ifpa.edu.br;
 *   - todo dia às 6h: os PDFs do mês (calendário, reservas por equipamento) e a folha
 *     de tickets da semana são atualizados na pasta do Drive "LabMaker · Impressos";
 *   - todo dia 1º às 7h: o calendário e a lista do mês chegam por e-mail ao LabMaker.
 *
 * Para imprimir a qualquer momento: abra a pasta no Drive (computador ou celular) e
 * use Imprimir, ou use os links de impressão mostrados por mostrarLinksDeImpressao().
 */

const PASTA_IMPRESSOS = 'LabMaker · Impressos';
const SITE_AGENDA_API = 'https://makermarajo.com/api/agenda.php';
const LINK_QR = 'https://makermarajo.com/agendamento';

/* ------------------------------------------------------------------ leitura */

/** Código curto e estável de uma reserva (o mesmo para todos os encontros de uma série) */
function codigoReserva(id) {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(id));
  let c = '';
  for (let i = 0; i < 6; i++) c += letras[(bytes[i] & 255) % letras.length];
  return 'LM-' + c.slice(0, 3) + '-' + c.slice(3);
}

/** Reservas/atividades da agenda do LabMaker entre duas datas, com os dados para os impressos */
function lerReservas(de, ate) {
  const agenda = CalendarApp.getCalendarById(AGENDA_ID) || CalendarApp.getDefaultCalendar();
  return agenda.getEvents(de, ate).filter(function (ev) {
    let livre = false;
    tentar(function () { livre = String(ev.getTransparency()).toUpperCase() === 'TRANSPARENT'; });
    return !livre;
  }).map(function (ev) {
    const desc = String(ev.getDescription() || '').replace(/<[^>]+>/g, '\n');
    const campo = function (rot) {
      const m = desc.match(new RegExp('^\\s*' + rot + ':\\s*(.+)$', 'mi'));
      return m ? m[1].trim() : '';
    };
    const tag = function (k) { let v = ''; tentar(function () { v = ev.getTag(k) || ''; }); return v; };
    const solicitante = campo('Solicitante');
    const sm = solicitante.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
    const titulo = String(ev.getTitle() || '');
    return {
      inicio: ev.isAllDayEvent() ? ev.getAllDayStartDate() : ev.getStartTime(),
      fim: ev.isAllDayEvent() ? ev.getAllDayEndDate() : ev.getEndTime(),
      diaInteiro: ev.isAllDayEvent(),
      alvo: tag('alvo') || campo('Espaço / equipamento') || titulo.replace(/^Reserva LabMaker:\s*/, ''),
      servico: tag('servico') || campo('Finalidade') || (titulo.indexOf('Reserva LabMaker:') === 0 ? '' : titulo),
      nome: tag('nome') || (sm ? sm[1] : solicitante),
      vinculo: tag('vinculo') || (sm ? sm[2] : ''),
      email: tag('email') || campo('E-mail'),
      codigo: tag('codigo') || codigoReserva(ev.getId()),
    };
  });
}

/** Feriados e pontos facultativos (o site já junta o calendário de feriados do Google) */
function lerDatasEspeciais(de, ate) {
  try {
    const dados = JSON.parse(UrlFetchApp.fetch(SITE_AGENDA_API, { muteHttpExceptions: true }).getContentText());
    return (dados.eventos || []).filter(function (e) { return e.tipo; }).map(function (e) {
      return { inicio: new Date(e.inicio), titulo: e.titulo, tipo: e.tipo };
    }).filter(function (e) { return e.inicio >= de && e.inicio < ate; });
  } catch (err) {
    console.warn(err);
    return [];
  }
}

/** QR code como imagem embutida (guardado em cache por 6 h) */
function qrDataUri(texto) {
  const cache = CacheService.getScriptCache();
  const chave = 'qr:' + texto;
  const salvo = cache.get(chave);
  if (salvo) return salvo;
  try {
    const r = UrlFetchApp.fetch('https://quickchart.io/qr?size=300&margin=1&text=' + encodeURIComponent(texto), { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return '';
    const uri = 'data:image/png;base64,' + Utilities.base64Encode(r.getContent());
    tentar(function () { cache.put(chave, uri, 21600); });
    return uri;
  } catch (err) {
    console.warn(err);
    return '';
  }
}

function pdfDe(html, nome) {
  return Utilities.newBlob(html, 'text/html', nome + '.html').getAs('application/pdf').setName(nome + '.pdf');
}

/* ------------------------------------------------------------------ ticket da reserva */

/** Chamado pelo doPost depois de criar a reserva */
function enviarTicket(r) {
  const pdf = pdfDe(impTicket(r, qrDataUri(LINK_QR)), 'Ticket ' + r.codigo);
  const copia = String(r.email).toLowerCase() === AGENDA_ID ? '' : AGENDA_ID;
  MailApp.sendEmail({
    to: r.email,
    bcc: copia,
    replyTo: AGENDA_ID,
    name: 'LabMaker Marajó',
    subject: 'Reserva confirmada · ' + impEquip(r.alvo).nome + ' · ' + impData(r.inicio) + ' · ' + r.codigo,
    htmlBody: impEmailTicket(r),
    attachments: [pdf],
  });
}

/* ------------------------------------------------------------------ PDFs do mês e da semana */

/** Pasta "LabMaker · Impressos" (criada na 1ª vez e compartilhada só com as contas do painel) */
function pastaRaiz() {
  const it = DriveApp.getFoldersByName(PASTA_IMPRESSOS);
  if (it.hasNext()) return it.next();
  const pasta = DriveApp.createFolder(PASTA_IMPRESSOS);
  (typeof PERMITIDOS !== 'undefined' ? PERMITIDOS : []).forEach(function (e) {
    if (e !== AGENDA_ID) tentar(function () { pasta.addViewer(e); });
  });
  return pasta;
}

function pastaDoMes(ano, mes) {
  const raiz = pastaRaiz();
  const nome = ano + '-' + imp2(mes + 1) + ' · ' + IMP_MESES[mes];
  const it = raiz.getFoldersByName(nome);
  return it.hasNext() ? it.next() : raiz.createFolder(nome);
}

/** Salva substituindo o arquivo de mesmo nome (o link do arquivo muda, a pasta não) */
function salvarNaPasta(pasta, blob) {
  const antigos = pasta.getFilesByName(blob.getName());
  while (antigos.hasNext()) antigos.next().setTrashed(true);
  return pasta.createFile(blob);
}

function documentosDoMes(ano, mes) {
  const de = new Date(Date.UTC(ano, mes, 1, 3));
  const ate = new Date(Date.UTC(ano, mes + 1, 1, 3));
  const reservas = lerReservas(de, ate);
  const agora = new Date();
  return {
    calendario: impCalendarioMes({ ano: ano, mes: mes, eventos: reservas, especiais: lerDatasEspeciais(de, ate), qr: qrDataUri(LINK_QR), geradoEm: agora }),
    reservas: impReservasEquipamento({ titulo: IMP_MESES[mes] + ' de ' + ano, eventos: reservas, geradoEm: agora }),
  };
}

function gerarImpressosDoMes(ano, mes) {
  const docs = documentosDoMes(ano, mes);
  const pasta = pastaDoMes(ano, mes);
  const nomeMes = IMP_MESES[mes] + ' ' + ano;
  return [
    salvarNaPasta(pasta, pdfDe(docs.calendario, 'Calendário ' + nomeMes)),
    salvarNaPasta(pasta, pdfDe(docs.reservas, 'Reservas por equipamento ' + nomeMes)),
  ];
}

/** Segunda a domingo da semana que contém "dia" */
function semanaDe(dia) {
  const p = impP(dia);
  const segunda = new Date(Date.UTC(p.ano, p.mes, p.dia - ((p.sem + 6) % 7), 3));
  return { de: segunda, ate: new Date(segunda.getTime() + 7 * DIA_MS) };
}

function documentoTicketsDaSemana(dia) {
  const s = semanaDe(dia || new Date());
  const lista = lerReservas(s.de, s.ate).sort(function (a, b) { return a.inicio - b.inicio; });
  const titulo = impData(s.de).slice(0, 5) + ' a ' + impData(new Date(s.ate.getTime() - DIA_MS));
  return { html: impFolhaTickets(lista, qrDataUri(LINK_QR), titulo), titulo: titulo, de: s.de };
}

function gerarTicketsDaSemana() {
  const d = documentoTicketsDaSemana(new Date());
  const p = impP(d.de);
  return salvarNaPasta(pastaDoMes(p.ano, p.mes), pdfDe(d.html, 'Tickets da semana ' + d.titulo.replace(/\//g, '-')));
}

/* ------------------------------------------------------------------ gatilhos */

/** Todo dia às 6h: mês atual (e o próximo a partir do dia 20) + tickets da semana */
function atualizarImpressos() {
  const hoje = impP(new Date());
  gerarImpressosDoMes(hoje.ano, hoje.mes);
  if (hoje.dia >= 20) {
    const prox = new Date(Date.UTC(hoje.ano, hoje.mes + 1, 1, 3));
    gerarImpressosDoMes(impP(prox).ano, impP(prox).mes);
  }
  gerarTicketsDaSemana();
}

/** Dia 1º às 7h: calendário e lista do mês por e-mail para o LabMaker */
function enviarImpressosDoMes() {
  const hoje = impP(new Date());
  const arquivos = gerarImpressosDoMes(hoje.ano, hoje.mes);
  MailApp.sendEmail({
    to: AGENDA_ID,
    name: 'LabMaker Marajó',
    subject: 'Impressos de ' + IMP_MESES[hoje.mes] + ' ' + hoje.ano + ' · calendário e reservas',
    htmlBody: '<p>Seguem o calendário do mês (A4 paisagem, para o quadro) e a lista de reservas por equipamento.</p>' +
      '<p>Eles também ficam na pasta <b>' + PASTA_IMPRESSOS + '</b> do Google Drive e são atualizados todo dia às 6h.</p>',
    attachments: arquivos.map(function (f) { return f.getBlob(); }),
  });
}

/** Rode UMA vez pelo editor (▶ Executar). Cria os gatilhos e a chave dos links de impressão. */
function instalarAutomacao() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (['atualizarImpressos', 'enviarImpressosDoMes'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('atualizarImpressos').timeBased().everyDays(1).atHour(6).inTimezone('America/Belem').create();
  ScriptApp.newTrigger('enviarImpressosDoMes').timeBased().onMonthDay(1).atHour(7).inTimezone('America/Belem').create();
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('CHAVE_IMPRESSAO')) props.setProperty('CHAVE_IMPRESSAO', Utilities.getUuid().replace(/-/g, '').slice(0, 20));
  atualizarImpressos();
  mostrarLinksDeImpressao();
}

/** Mostra no registro (Log) os links para abrir e imprimir pelo navegador */
function mostrarLinksDeImpressao() {
  const chave = PropertiesService.getScriptProperties().getProperty('CHAVE_IMPRESSAO');
  const base = ScriptApp.getService().getUrl() + '?acao=imprimir&chave=' + chave;
  console.log('Calendário do mês:            ' + base + '&tipo=calendario');
  console.log('Reservas por equipamento:     ' + base + '&tipo=reservas');
  console.log('Tickets da semana:            ' + base + '&tipo=tickets');
  console.log('(outro mês: acrescente &mes=2026-12)');
}

/** Página pronta para imprimir (Ctrl+P), protegida pela chave. Chamada pelo doGet. */
function paginaDeImpressao(p) {
  const chave = PropertiesService.getScriptProperties().getProperty('CHAVE_IMPRESSAO');
  if (!chave || p.chave !== chave) return HtmlService.createHtmlOutput('<p>Link de impressão inválido.</p>');
  const hoje = impP(new Date());
  const m = String(p.mes || '').match(/^(\d{4})-(\d{2})$/);
  const ano = m ? Number(m[1]) : hoje.ano;
  const mes = m ? Number(m[2]) - 1 : hoje.mes;
  let html;
  if (p.tipo === 'tickets') html = documentoTicketsDaSemana(new Date()).html;
  else {
    const docs = documentosDoMes(ano, mes);
    html = p.tipo === 'reservas' ? docs.reservas : docs.calendario;
  }
  return HtmlService.createHtmlOutput(html).setTitle('Imprimir · LabMaker');
}

/* ------------------------------------------------------------------ teste */

/** Rode pelo editor para receber no e-mail do LabMaker todos os PDFs com dados reais (sem enviar a ninguém mais) */
function testarImpressos() {
  const hoje = impP(new Date());
  const docs = documentosDoMes(hoje.ano, hoje.mes);
  const anexos = [
    pdfDe(docs.calendario, 'TESTE Calendário'),
    pdfDe(docs.reservas, 'TESTE Reservas por equipamento'),
    pdfDe(documentoTicketsDaSemana(new Date()).html, 'TESTE Tickets da semana'),
  ];
  const proxima = lerReservas(new Date(), new Date(Date.now() + 60 * DIA_MS))[0];
  if (proxima) anexos.push(pdfDe(impTicket(proxima, qrDataUri(LINK_QR)), 'TESTE Ticket ' + proxima.codigo));
  MailApp.sendEmail({
    to: AGENDA_ID,
    name: 'LabMaker Marajó',
    subject: 'TESTE · impressos do LabMaker',
    htmlBody: (proxima ? impEmailTicket(proxima) : '') + '<p>Teste dos impressos gerados pelo Google.</p>',
    attachments: anexos,
  });
}
