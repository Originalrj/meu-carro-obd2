// =============================================
// aplicacoes.js — Base de aplicações de disco de freio dianteiro
//
// Conferida em catálogos públicos de fabricantes (Fremax, Hipper, TRW)
// em dez/2026. Cada modelo pode ter VARIAÇÃO por ano, motor ou versão:
// a base guarda todas as opções e o discriminador quando ele existe.
// Sem discriminador confiável, o app NÃO indica: pede confirmação visual.
// =============================================
const APLICACOES_DISCO = [
    { marca: /chevrolet|gm/i, modelo: /onix/i, opcoes: [
        { anos: [2013, 2019], rotulo: 'Ventilado 240mm', termo: 'disco freio dianteiro ventilado 240mm fremax bd3545' },
        { anos: [2020, 2026], rotulo: 'Ventilado 256mm', termo: 'disco freio dianteiro ventilado 256mm fremax bd3548' } ] },
    { marca: /hyundai/i, modelo: /hb20/i, opcoes: [
        { anos: [2013, 2026], motor: /1\.0(?!.*turbo)/i, rotulo: 'Ventilado 256mm espessura 18mm (1.0 aspirado)', termo: 'disco freio dianteiro ventilado 256mm 18mm fremax bd5203' },
        { anos: [2013, 2026], motor: /1\.6|turbo/i, rotulo: 'Ventilado 256mm espessura 22mm (1.6/turbo)', termo: 'disco freio dianteiro ventilado 256mm 22mm fremax bd5206' } ] },
    { marca: /fiat/i, modelo: /argo|cronos/i, opcoes: [
        { anos: [2018, 2026], motor: /1\.0/i, rotulo: 'Sólido 257,5mm (1.0)', termo: 'disco freio dianteiro solido 257mm fremax bd3466' },
        { anos: [2018, 2026], motor: /1\.3/i, rotulo: 'Ventilado 257mm (1.3)', termo: 'disco freio dianteiro ventilado 257mm fremax bd1650' },
        { anos: [2017, 2021], motor: /1\.8/i, rotulo: 'Ventilado 284mm (1.8)', termo: 'disco freio dianteiro ventilado 284mm fremax bd0356' } ] },
    { marca: /fiat/i, modelo: /mobi/i, opcoes: [
        { anos: [2017, 2026], rotulo: 'Sólido 257,5mm', termo: 'disco freio dianteiro solido 257mm fremax bd3466' } ] },
    { marca: /fiat/i, modelo: /\buno\b/i, opcoes: [
        { anos: [2010, 2021], rotulo: 'Ventilado 240mm', termo: 'disco freio dianteiro ventilado 240mm fremax bd8929' },
        { anos: [2010, 2021], rotulo: 'Sólido 257,5mm', termo: 'disco freio dianteiro solido 257mm fremax bd3466' } ] },
    { marca: /volkswagen|vw/i, modelo: /polo|virtus/i, opcoes: [
        { anos: [2018, 2026], motor: /mpi|msi|1\.6|aspirado/i, rotulo: 'Ventilado 256mm (aspirado)', termo: 'disco freio dianteiro ventilado 256mm fremax bd5650' },
        { anos: [2018, 2026], motor: /tsi|gts|turbo/i, rotulo: 'Ventilado 276mm (TSI/GTS)', termo: 'disco freio dianteiro ventilado 276mm fremax bd5648' } ] },
    { marca: /volkswagen|vw/i, modelo: /gol|voyage|saveiro/i, opcoes: [
        { anos: [2009, 2013], rotulo: 'Ventilado 239mm (versões aro 13)', termo: 'disco freio dianteiro ventilado 239mm hipper hf87' },
        { anos: [2012, 2023], rotulo: 'Ventilado 256mm', termo: 'disco freio dianteiro ventilado 256mm hipper hf87b' },
        { anos: [2013, 2023], rotulo: 'Ventilado 280mm (algumas versões)', termo: 'disco freio dianteiro ventilado 280mm fremax bd9611' } ] },
    { marca: /toyota/i, modelo: /corolla/i, opcoes: [
        { anos: [2015, 2019], rotulo: 'Ventilado 277mm', termo: 'disco freio dianteiro ventilado 277mm fremax bd5443' },
        { anos: [2020, 2026], rotulo: 'Ventilado 282mm', termo: 'disco freio dianteiro ventilado 282mm fremax bd5448' } ] },
    { marca: /honda/i, modelo: /civic/i, opcoes: [
        { anos: [2017, 2021], rotulo: 'Ventilado 282mm', termo: 'disco freio dianteiro ventilado 282mm fremax bd1705' } ] },
    { marca: /renault/i, modelo: /kwid/i, opcoes: [
        { anos: [2018, 2026], rotulo: 'Sólido 215mm', termo: 'disco freio dianteiro solido 215mm fremax bd3103' },
        { anos: [2018, 2026], rotulo: 'Ventilado 238mm', termo: 'disco freio dianteiro ventilado 238mm fremax bd3106' } ] },
    { marca: /renault/i, modelo: /sandero|logan/i, opcoes: [
        { anos: [2015, 2026], motor: /^(?!.*\brs\b).*$/i, rotulo: 'Ventilado 258mm', termo: 'disco freio dianteiro ventilado 258mm fremax bd3108' },
        { anos: [2015, 2022], motor: /\brs\b|2\.0/i, rotulo: 'Ventilado 280mm (RS 2.0)', termo: 'disco freio dianteiro ventilado 280mm hipper hf829' } ] },
    { marca: /jeep/i, modelo: /renegade/i, opcoes: [
        { anos: [2016, 2026], rotulo: 'Ventilado 305mm', termo: 'disco freio dianteiro ventilado 305mm fremax bd3608' } ] }
];
// Retorna as opções de disco compatíveis com o veículo (ano + motor quando
// o discriminador existe). 1 opção = certeza; várias = variação a confirmar.
function opcoesDiscoVeiculo(veiculo) {
    if (!veiculo) return null;
    const base = APLICACOES_DISCO.find(a => a.marca.test(veiculo.marca || '') && a.modelo.test(veiculo.modelo || ''));
    if (!base) return null;
    const ano = parseInt(veiculo.ano, 10) || 0;
    const motor = String(veiculo.motor || '') + ' ' + String(veiculo.modelo || '');
    let opcoes = base.opcoes.filter(o => !ano || (ano >= o.anos[0] && ano <= o.anos[1]));
    const comMotor = opcoes.filter(o => o.motor && o.motor.test(motor));
    if (comMotor.length) opcoes = comMotor;
    else if (opcoes.some(o => o.motor) && !String(veiculo.motor || '').trim()) {
        // variação por motor e motor não informado: mantém todas p/ confirmar
    }
    return opcoes.length ? opcoes : null;
}

// Pastilha dianteira — conferida em catálogos Cobreq/Syl/TRW (dez/2026).
const APLICACOES_PASTILHA = [
    { marca: /chevrolet|gm/i, modelo: /onix/i, opcoes: [
        { anos: [2013, 2019], rotulo: 'Teves Cobreq N-367', termo: 'pastilha freio dianteira teves cobreq n-367' },
        { anos: [2020, 2026], rotulo: 'TRW Cobreq N-2092', termo: 'pastilha freio dianteira trw cobreq n-2092' } ] },
    { marca: /hyundai/i, modelo: /hb20/i, opcoes: [
        { anos: [2013, 2019], motor: /1\.0(?!.*turbo)/i, rotulo: 'Mando Cobreq N-1286 (1.0)', termo: 'pastilha freio dianteira mando cobreq n-1286' },
        { anos: [2013, 2019], motor: /1\.6|turbo/i, rotulo: 'Mando Cobreq N-1272 (1.6/turbo)', termo: 'pastilha freio dianteira mando cobreq n-1272' },
        { anos: [2020, 2026], motor: /1\.0(?!.*turbo)/i, rotulo: 'Mando Cobreq N-2131 (1.0)', termo: 'pastilha freio dianteira mando cobreq n-2131' },
        { anos: [2020, 2026], motor: /1\.6|turbo/i, rotulo: 'Mando Cobreq N-2120 (1.6/turbo)', termo: 'pastilha freio dianteira mando cobreq n-2120' } ] },
    { marca: /fiat/i, modelo: /argo|cronos/i, opcoes: [
        { anos: [2018, 2026], motor: /1\.0/i, rotulo: 'Teves Cobreq N-598 (1.0)', termo: 'pastilha freio dianteira teves cobreq n-598' },
        { anos: [2018, 2026], motor: /1\.3/i, rotulo: 'Teves Cobreq N-547 (1.3)', termo: 'pastilha freio dianteira teves cobreq n-547' },
        { anos: [2018, 2021], motor: /1\.8/i, rotulo: 'Teves Cobreq N-543 (1.8)', termo: 'pastilha freio dianteira teves cobreq n-543' } ] },
    { marca: /fiat/i, modelo: /mobi/i, opcoes: [
        { anos: [2017, 2026], rotulo: 'Teves Cobreq N-598', termo: 'pastilha freio dianteira teves cobreq n-598' },
        { anos: [2017, 2020], rotulo: 'Teves Cobreq N-547 (catálogos divergem)', termo: 'pastilha freio dianteira teves cobreq n-547' } ] },
    { marca: /fiat/i, modelo: /\buno\b/i, opcoes: [
        { anos: [2010, 2021], rotulo: 'Teves Cobreq N-598', termo: 'pastilha freio dianteira teves cobreq n-598' } ] },
    { marca: /volkswagen|vw/i, modelo: /polo|virtus/i, opcoes: [
        { anos: [2018, 2026], motor: /mpi|msi|1\.6|aspirado/i, rotulo: 'Teves Cobreq N-252 (aspirado)', termo: 'pastilha freio dianteira teves cobreq n-252' },
        { anos: [2018, 2026], motor: /tsi|gts|turbo/i, rotulo: 'Teves Cobreq N-2042 (TSI/GTS)', termo: 'pastilha freio dianteira teves cobreq n-2042' } ] },
    { marca: /volkswagen|vw/i, modelo: /gol|voyage|saveiro/i, opcoes: [
        { anos: [2009, 2011], rotulo: 'Bosch FSII Cobreq N-288', termo: 'pastilha freio dianteira bosch cobreq n-288' },
        { anos: [2012, 2023], rotulo: 'Teves Cobreq N-286', termo: 'pastilha freio dianteira teves cobreq n-286' },
        { anos: [2013, 2023], rotulo: 'Teves Cobreq N-252 (catálogos divergem)', termo: 'pastilha freio dianteira teves cobreq n-252' } ] },
    { marca: /toyota/i, modelo: /corolla/i, opcoes: [
        { anos: [2015, 2019], rotulo: 'Bosch Cobreq N-1764', termo: 'pastilha freio dianteira cobreq n-1764' },
        { anos: [2020, 2026], rotulo: 'Cobreq N-2123', termo: 'pastilha freio dianteira cobreq n-2123' } ] },
    { marca: /honda/i, modelo: /civic/i, opcoes: [
        { anos: [2017, 2021], rotulo: 'Nissin Cobreq N-1758', termo: 'pastilha freio dianteira nissin cobreq n-1758' } ] },
    { marca: /renault/i, modelo: /kwid/i, opcoes: [
        { anos: [2018, 2019], rotulo: 'Cobreq N-459 (disco sólido)', termo: 'pastilha freio dianteira cobreq n-459' },
        { anos: [2020, 2026], rotulo: 'Cobreq N-2119 (disco ventilado)', termo: 'pastilha freio dianteira cobreq n-2119' } ] },
    { marca: /renault/i, modelo: /sandero|logan/i, opcoes: [
        { anos: [2015, 2026], motor: /^(?!.*\brs\b).*$/i, rotulo: 'Teves Cobreq N-457', termo: 'pastilha freio dianteira teves cobreq n-457' },
        { anos: [2015, 2021], motor: /\brs\b|2\.0/i, rotulo: 'Teves/TRW Cobreq N-453 (RS)', termo: 'pastilha freio dianteira cobreq n-453' } ] },
    { marca: /jeep/i, modelo: /renegade/i, opcoes: [
        { anos: [2016, 2026], rotulo: 'Mando Cobreq N-1774', termo: 'pastilha freio dianteira mando cobreq n-1774' } ] }
];
function opcoesPastilhaVeiculo(veiculo) {
    if (!veiculo) return null;
    const base = APLICACOES_PASTILHA.find(a => a.marca.test(veiculo.marca || '') && a.modelo.test(veiculo.modelo || ''));
    if (!base) return null;
    const ano = parseInt(veiculo.ano, 10) || 0;
    const motor = String(veiculo.motor || '') + ' ' + String(veiculo.modelo || '');
    let opcoes = base.opcoes.filter(o => !ano || (ano >= o.anos[0] && ano <= o.anos[1]));
    const comMotor = opcoes.filter(o => o.motor && o.motor.test(motor));
    if (comMotor.length) opcoes = comMotor;
    return opcoes.length ? opcoes : null;
}
