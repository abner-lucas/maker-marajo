/**
 * Prévia local dos impressos (não publica nada).
 *   node apps-script/previa/gerar-previa.cjs
 * Usa os mesmos modelos de apps-script/Impressos.gs, os feriados e a reserva real
 * vindos de makermarajo.com/api/agenda.php e algumas reservas de EXEMPLO para mostrar
 * as cores de cada equipamento. Gera HTML, PDF e PNG em apps-script/previa/saida/.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const AQUI = __dirname;
const SAIDA = path.join(AQUI, 'saida');
fs.mkdirSync(SAIDA, { recursive: true });

const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(AQUI, '..', 'Impressos.gs'), 'utf8'), ctx);

const NAVEGADOR = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find((p) => fs.existsSync(p));

const em = (dia, h, m, durMin) => {
  const ini = new Date(`2026-11-${String(dia).padStart(2, '0')}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00-03:00`);
  return { inicio: ini, fim: new Date(ini.getTime() + durMin * 60000) };
};

async function main() {
  const api = await (await fetch('https://makermarajo.com/api/agenda.php')).json();
  const qrResp = await fetch('https://quickchart.io/qr?size=300&margin=1&text=' + encodeURIComponent('https://makermarajo.com/agendamento'));
  const qr = 'data:image/png;base64,' + Buffer.from(await qrResp.arrayBuffer()).toString('base64');

  const especiais = api.eventos.filter((e) => e.tipo).map((e) => ({ inicio: new Date(e.inicio), titulo: e.titulo, tipo: e.tipo }));

  // reserva real (Fossa Verde) — dados da descrição do evento
  const fossa = api.eventos
    .filter((e) => !e.tipo && /Sala de aula/.test(e.titulo))
    .map((e) => ({
      inicio: new Date(e.inicio), fim: new Date(e.fim),
      alvo: 'Sala de aula do LabMaker (espaço inteiro)',
      servico: 'Projeto de pesquisa: protótipo de Fossa Verde',
      nome: 'Douglas A. C. Pereira e Isalene P. dos Santos', vinculo: 'Estudante IFPA Breves',
      codigo: 'LM-2611-F0SV',
    }));

  // EXEMPLOS (fictícios) só para a prévia
  const exemplos = [
    { ...em(4, 14, 0, 120), alvo: 'Impressoras 3D', servico: 'Oficina de impressão 3D', nome: 'Profa. Ana Ribeiro (exemplo)', vinculo: 'Docente', codigo: 'LM-2611-A3D1' },
    { ...em(10, 8, 0, 120), alvo: 'Cortadora Laser CNC', servico: 'Chaveiros em MDF para a feira', nome: 'Carlos Souza (exemplo)', vinculo: 'Estudante', codigo: 'LM-2611-L4S2' },
    { ...em(13, 15, 0, 90), alvo: 'Kits de Robótica & Arena Robot Soccer', servico: 'Treino Robot Soccer', nome: 'Equipe Robótica (exemplo)', vinculo: 'Projeto de extensão', codigo: 'LM-2611-R0B3' },
    { ...em(17, 9, 30, 60), alvo: 'Scanners 3D', servico: 'Digitalização de cerâmica marajoara', nome: 'Maria Lima (exemplo)', vinculo: 'Pesquisadora', codigo: 'LM-2611-SC4N' },
    { ...em(24, 19, 0, 120), alvo: 'Placas Arduino', servico: 'Aula de Arduino', nome: 'Prof. João Silva (exemplo)', vinculo: 'Docente', codigo: 'LM-2611-ARD5' },
    { ...em(27, 14, 0, 180), alvo: 'Impressoras 3D', servico: 'Peças do chassi do robô', nome: 'Equipe Robótica (exemplo)', vinculo: 'Projeto de extensão', codigo: 'LM-2611-A3D6' },
  ];

  const novembro = [...fossa, ...exemplos].filter((e) => e.inicio.getUTCMonth() === 10 || (e.inicio.getUTCMonth() === 10));
  const agora = new Date();

  const arquivos = {
    '1-calendario-novembro-2026': { html: ctx.impCalendarioMes({ ano: 2026, mes: 10, eventos: novembro, especiais, qr, geradoEm: agora }), paisagem: true },
    '2-reservas-por-equipamento-novembro-2026': { html: ctx.impReservasEquipamento({ titulo: 'Novembro de 2026', eventos: novembro, geradoEm: agora }) },
    '3-ticket-reserva-fossa-verde': {
      html: ctx.impTicket({
        codigo: 'LM-2611-F0SV', alvo: 'Sala de aula do LabMaker (espaço inteiro)',
        servico: 'Projeto de pesquisa: protótipo de Fossa Verde', nome: 'Douglas A. C. Pereira e Isalene P. dos Santos',
        vinculo: 'Estudante IFPA Breves', inicio: fossa.find((e) => e.inicio > agora)?.inicio ?? fossa[0].inicio,
        fim: fossa.find((e) => e.inicio > agora)?.fim ?? fossa[0].fim,
        repeticao: 'Semanal: quarta e quinta · até 10/12/2026', encontros: fossa.length,
      }, qr),
    },
    '4-folha-de-tickets-semana': {
      html: ctx.impFolhaTickets(
        [...fossa, ...exemplos]
          .filter((e) => e.inicio >= new Date('2026-11-23T00:00:00-03:00') && e.inicio < new Date('2026-11-30T00:00:00-03:00'))
          .sort((a, b) => a.inicio - b.inicio)
          .map((e) => (e.codigo === 'LM-2611-F0SV' ? { ...e, repeticao: 'Semanal: quarta e quinta · até 10/12/2026', encontros: fossa.length } : e)),
        qr, '23 a 29/11/2026'
      ),
    },
  };

  // e-mail que chega junto com o ticket (corpo da mensagem)
  const ticketFossa = { codigo: 'LM-2611-F0SV', alvo: 'Sala de aula do LabMaker (espaço inteiro)', servico: 'Projeto de pesquisa: protótipo de Fossa Verde',
    nome: 'Douglas A. C. Pereira', vinculo: 'Estudante IFPA Breves', inicio: fossa[0].inicio, fim: fossa[0].fim,
    repeticao: 'Semanal: quarta e quinta · até 10/12/2026', encontros: fossa.length };
  arquivos['5-email-da-reserva'] = { html: '<!DOCTYPE html><meta charset="utf-8"><body style="margin:0">' + ctx.impEmailTicket(ticketFossa) + '</body>', soImagem: true };

  for (const [nome, { html, paisagem, soImagem }] of Object.entries(arquivos)) {
    const h = path.join(SAIDA, nome + '.html');
    fs.writeFileSync(h, html);
    const url = 'file:///' + h.replace(/\\/g, '/');
    if (!soImagem) execFileSync(NAVEGADOR, ['--headless', '--disable-gpu', '--no-pdf-header-footer', '--print-to-pdf=' + path.join(SAIDA, nome + '.pdf'), url], { stdio: 'ignore' });
    execFileSync(NAVEGADOR, ['--headless', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1.5',
      '--window-size=' + (paisagem ? '1123,794' : soImagem ? '700,720' : '794,1123'), '--screenshot=' + path.join(SAIDA, nome + '.png'), url], { stdio: 'ignore' });
    console.log('ok', nome);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });

// ---- prévia do painel de impressos (Painel.gs) ----
(function previaPainel() {
  const c = {}; vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(AQUI, '..', 'Painel.gs'), 'utf8').replace(/^const /gm, 'var '), c);
  const dados = { email: 'labmaker.breves@ifpa.edu.br', pasta: '#', automatico: false,
    meses: ['2026-10|Outubro de 2026', '2026-11|Novembro de 2026|1', '2026-12|Dezembro de 2026', '2027-01|Janeiro de 2027', '2027-02|Fevereiro de 2027']
      .map((s) => { const [valor, nome, atual] = s.split('|'); return { valor, nome, atual: !!atual }; }) };
  // mini-intérprete dos <? ?> / <?= ?> do HtmlService
  let js = 'let out="";with(d){', resto = c.PAINEL_HTML, re = /<\?(=?)([\s\S]*?)\?>/g, ult = 0, m;
  while ((m = re.exec(resto))) { js += 'out+=' + JSON.stringify(resto.slice(ult, m.index)) + ';' + (m[1] ? 'out+=(' + m[2] + ');' : m[2]); ult = re.lastIndex; }
  js += 'out+=' + JSON.stringify(resto.slice(ult)) + ';}return out;';
  const html = new Function('d', js)(dados).replace('<script>', '<script>var google={script:{run:{}}};');
  const h = path.join(SAIDA, '6-painel-de-impressos.html');
  fs.writeFileSync(h, html);
  execFileSync(NAVEGADOR, ['--headless', '--disable-gpu', '--hide-scrollbars', '--window-size=1100,900', '--screenshot=' + h.replace('.html', '.png'), 'file:///' + h.split(path.sep).join('/')], { stdio: 'ignore' });
  console.log('ok 6-painel-de-impressos');
})();
