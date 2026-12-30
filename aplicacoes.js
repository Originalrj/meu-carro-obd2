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
    { marca: /toyota/i, modelo: /corolla(?!.*cross)/i, opcoes: [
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
        { anos: [2016, 2026], rotulo: 'Ventilado 305mm', termo: 'disco freio dianteiro ventilado 305mm fremax bd3608' } ] },
    { marca: /fiat/i, modelo: /strada/i, opcoes: [
        { anos: [2020, 2026], motor: /1\.3|1\.4/i, rotulo: 'Ventilado 257mm (1.3/1.4)', termo: 'disco freio dianteiro ventilado 257mm hipper hf30' },
        { anos: [2024, 2026], motor: /1\.0|turbo/i, rotulo: 'Ventilado 257mm (1.0T — confirme o diâmetro)', termo: 'disco freio dianteiro ventilado 257mm fremax bd5056' } ] },
    { marca: /volkswagen|vw/i, modelo: /t-?cross|nivus/i, opcoes: [
        { anos: [2019, 2026], rotulo: 'Ventilado 276mm', termo: 'disco freio dianteiro ventilado 276mm fremax bd5648' } ] },
    { marca: /hyundai/i, modelo: /creta/i, opcoes: [
        { anos: [2017, 2024], rotulo: 'Ventilado 300mm', termo: 'disco freio dianteiro ventilado 300mm fremax bd0586' } ] },
    { marca: /chevrolet|gm/i, modelo: /tracker/i, opcoes: [
        { anos: [2020, 2026], rotulo: 'Ventilado 276mm', termo: 'disco freio dianteiro ventilado 276mm fremax bd1573' } ] },
    { marca: /jeep/i, modelo: /compass/i, opcoes: [
        { anos: [2016, 2026], rotulo: 'Ventilado 305mm', termo: 'disco freio dianteiro ventilado 305mm fremax bd3608' } ] },
    { marca: /fiat/i, modelo: /toro/i, opcoes: [
        { anos: [2016, 2026], motor: /^(?!.*2\.2).*$/i, rotulo: 'Ventilado 305mm', termo: 'disco freio dianteiro ventilado 305mm fremax bd3608' },
        { anos: [2025, 2026], motor: /2\.2/i, rotulo: 'Ventilado 330mm (2.2 diesel)', termo: 'disco freio dianteiro ventilado 330mm fremax bd3609' } ] },
    { marca: /fiat/i, modelo: /pulse|fastback/i, opcoes: [
        { anos: [2021, 2026], motor: /1\.3/i, rotulo: 'Ventilado 257mm (1.3 aspirado)', termo: 'disco freio dianteiro ventilado 257mm fremax bd1650' },
        { anos: [2021, 2026], motor: /t200|1\.0/i, rotulo: 'Ventilado 284mm (1.0 T200)', termo: 'disco freio dianteiro ventilado 284mm hipper hf42' },
        { anos: [2022, 2026], motor: /abarth|t270|1\.3.*turbo/i, rotulo: 'Ventilado 305mm (Abarth/T270)', termo: 'disco freio dianteiro ventilado 305mm hipper hf42c' } ] },
    { marca: /nissan/i, modelo: /kicks/i, opcoes: [
        { anos: [2016, 2025], motor: /1\.6/i, rotulo: 'Ventilado 258mm (1.6)', termo: 'disco freio dianteiro ventilado 258mm fremax bd4758' },
        { anos: [2026, 2026], motor: /turbo|1\.0/i, rotulo: 'Ventilado 296mm (1.0 turbo)', termo: 'disco freio dianteiro ventilado 296mm hipper hf615j' } ] },
    { marca: /honda/i, modelo: /hr-?v/i, opcoes: [
        { anos: [2015, 2022], motor: /1\.8/i, rotulo: 'Ventilado 293mm (1.8)', termo: 'disco freio dianteiro ventilado 293mm fremax bd4424' },
        { anos: [2019, 2026], motor: /1\.5/i, rotulo: 'Ventilado 282mm (1.5 — há anúncio de 312mm, confirme)', termo: 'disco freio dianteiro ventilado 282mm fremax bd1705' } ] },
    { marca: /toyota/i, modelo: /corolla.*cross/i, opcoes: [
        { anos: [2021, 2026], rotulo: 'Ventilado 305mm', termo: 'disco freio dianteiro ventilado 305mm fremax bd4137' } ] },
    { marca: /toyota/i, modelo: /hilux|sw4/i, opcoes: [
        { anos: [2016, 2026], rotulo: 'Ventilado 319mm (catálogos divergem: há 338mm — meça antes)', termo: 'disco freio dianteiro ventilado 319mm fremax bd4113' },
        { anos: [2016, 2020], rotulo: 'Ventilado 338mm (catálogos divergem: há 319mm — meça antes)', termo: 'disco freio dianteiro ventilado 338mm fremax bd2918' } ] },
    { marca: /mitsubishi/i, modelo: /eclipse/i, opcoes: [
        { anos: [2018, 2026], rotulo: 'Ventilado 294mm', termo: 'disco freio dianteiro ventilado 294mm fremax bd4644' } ] },
    { marca: /mitsubishi/i, modelo: /outlander/i, opcoes: [
        { anos: [2014, 2024], rotulo: 'Ventilado 294mm', termo: 'disco freio dianteiro ventilado 294mm fremax bd4644' },
        { anos: [2025, 2026], rotulo: 'Ventilado 350mm (nova geração PHEV)', termo: 'disco freio dianteiro ventilado 350mm outlander phev' } ] },
    { marca: /mitsubishi/i, modelo: /l200|triton/i, opcoes: [
        { anos: [2017, 2026], rotulo: 'Ventilado 320mm (New Triton 2.4 diesel — há 294mm em catálogo, meça)', termo: 'disco freio dianteiro ventilado 320mm fremax bd9996' },
        { anos: [2017, 2020], rotulo: 'Ventilado 294mm (catálogos divergem — meça antes)', termo: 'disco freio dianteiro ventilado 294mm fremax bd7019' } ] },
    { marca: /subaru/i, modelo: /forester/i, opcoes: [
        { anos: [2013, 2026], rotulo: 'Ventilado 293mm (varia por versão: há 316mm — meça)', termo: 'disco freio dianteiro ventilado 293mm fremax bd4702' },
        { anos: [2013, 2026], rotulo: 'Ventilado 316mm (XT/versões — meça antes)', termo: 'disco freio dianteiro ventilado 316mm fremax bd0035' } ] },
    { marca: /subaru/i, modelo: /\bxv\b|crosstrek/i, opcoes: [
        { anos: [2011, 2026], rotulo: 'Ventilado 293mm', termo: 'disco freio dianteiro ventilado 293mm fremax bd4702' } ] }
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
    { marca: /toyota/i, modelo: /corolla(?!.*cross)/i, opcoes: [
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
        { anos: [2016, 2026], rotulo: 'Mando Cobreq N-1774', termo: 'pastilha freio dianteira mando cobreq n-1774' } ] },
    { marca: /fiat/i, modelo: /strada/i, opcoes: [
        { anos: [2020, 2026], motor: /1\.3|1\.4/i, rotulo: 'Teves Cobreq N-772 (1.3/1.4)', termo: 'pastilha freio dianteira teves cobreq n-772' },
        { anos: [2024, 2026], motor: /1\.0|turbo/i, rotulo: 'Teves Cobreq N-543 (1.0T)', termo: 'pastilha freio dianteira teves cobreq n-543' } ] },
    { marca: /volkswagen|vw/i, modelo: /t-?cross|nivus/i, opcoes: [
        { anos: [2019, 2026], rotulo: 'Teves Cobreq N-2042', termo: 'pastilha freio dianteira teves cobreq n-2042' } ] },
    { marca: /hyundai/i, modelo: /creta/i, opcoes: [
        { anos: [2017, 2021], rotulo: 'Mando Cobreq N-2045', termo: 'pastilha freio dianteira mando cobreq n-2045' },
        { anos: [2021, 2026], rotulo: 'Mando Cobreq N-2169 (novo Creta)', termo: 'pastilha freio dianteira mando cobreq n-2169' } ] },
    { marca: /chevrolet|gm/i, modelo: /tracker/i, opcoes: [
        { anos: [2020, 2026], rotulo: 'TRW Cobreq N-2095', termo: 'pastilha freio dianteira trw cobreq n-2095' } ] },
    { marca: /jeep|fiat/i, modelo: /compass|toro/i, opcoes: [
        { anos: [2016, 2026], rotulo: 'Mando Cobreq N-1774', termo: 'pastilha freio dianteira mando cobreq n-1774' } ] },
    { marca: /fiat/i, modelo: /pulse|fastback/i, opcoes: [
        { anos: [2021, 2026], motor: /1\.3(?!.*turbo)/i, rotulo: 'Mando Cobreq N-2104 (1.3 aspirado)', termo: 'pastilha freio dianteira mando cobreq n-2104' },
        { anos: [2021, 2026], motor: /t200|1\.0/i, rotulo: 'Mando Cobreq N-2102 (1.0 T200)', termo: 'pastilha freio dianteira mando cobreq n-2102' },
        { anos: [2022, 2026], motor: /abarth|t270/i, rotulo: 'Mando Cobreq N-1774 (Abarth/T270)', termo: 'pastilha freio dianteira mando cobreq n-1774' } ] },
    { marca: /nissan/i, modelo: /kicks/i, opcoes: [
        { anos: [2016, 2025], rotulo: 'Akebono Cobreq N-2036 (1.6)', termo: 'pastilha freio dianteira akebono cobreq n-2036' } ] },
    { marca: /honda/i, modelo: /hr-?v/i, opcoes: [
        { anos: [2015, 2026], rotulo: 'Akebono Cobreq N-1780', termo: 'pastilha freio dianteira akebono cobreq n-1780' } ] },
    { marca: /toyota/i, modelo: /corolla.*cross/i, opcoes: [
        { anos: [2021, 2026], motor: /2\.0/i, rotulo: 'Akebono/Advics Cobreq N-2168 (2.0)', termo: 'pastilha freio dianteira cobreq n-2168' },
        { anos: [2021, 2026], motor: /hibrido|híbrido|1\.8/i, rotulo: 'Akebono Cobreq N-1468 (híbrido)', termo: 'pastilha freio dianteira akebono cobreq n-1468' } ] },
    { marca: /toyota/i, modelo: /hilux|sw4/i, opcoes: [
        { anos: [2016, 2026], rotulo: 'Sumitomo Cobreq N-1375', termo: 'pastilha freio dianteira sumitomo cobreq n-1375' } ] },
    { marca: /mitsubishi/i, modelo: /eclipse/i, opcoes: [
        { anos: [2018, 2026], rotulo: 'Advics Fras-le PD/2194', termo: 'pastilha freio dianteira advics fras-le pd2194 eclipse cross' } ] },
    { marca: /mitsubishi/i, modelo: /outlander/i, opcoes: [
        { anos: [2014, 2024], motor: /2\.0|diesel|phev/i, rotulo: 'Akebono Cobreq N-1300', termo: 'pastilha freio dianteira akebono cobreq n-1300' },
        { anos: [2014, 2018], motor: /3\.0|v6/i, rotulo: 'Sumitomo/Akebono Cobreq N-1446 (3.0 V6)', termo: 'pastilha freio dianteira cobreq n-1446' } ] },
    { marca: /mitsubishi/i, modelo: /l200|triton/i, opcoes: [
        { anos: [2017, 2022], rotulo: 'Cobreq N-1382 (confirme o ano — há variação)', termo: 'pastilha freio dianteira cobreq n-1382 l200 triton' } ] },
    { marca: /subaru/i, modelo: /forester|\bxv\b|crosstrek/i, opcoes: [
        { anos: [2011, 2021], rotulo: 'Tokico Cobreq N-1477 (confirme o formato)', termo: 'pastilha freio dianteira tokico cobreq n-1477 subaru' } ] }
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

// Bateria — catálogos Moura/Heliar (dez/2026). Polo positivo à direita em
// todos os casos abaixo; o que varia é Ah, caixa e tecnologia (EFB/AGM
// obrigatórias com start-stop — nunca substituir por convencional).
const APLICACOES_BATERIA = [
    { marca: /chevrolet|gm/i, modelo: /onix/i, opcoes: [
        { anos: [2013, 2026], motor: /manual|1\.0|1\.4/i, rotulo: '50Ah convencional (Moura M50ED)', termo: 'bateria 50ah moura m50ed' },
        { anos: [2020, 2024], motor: /automatico|automático/i, rotulo: '75Ah convencional caixa longa (Moura M75LD)', termo: 'bateria 75ah moura m75ld' } ] },
    { marca: /hyundai/i, modelo: /hb20/i, opcoes: [
        { anos: [2013, 2019], motor: /1\.0/i, rotulo: '50Ah convencional (Moura M50ED)', termo: 'bateria 50ah moura m50ed' },
        { anos: [2013, 2026], motor: /1\.6/i, rotulo: '60Ah convencional caixa alta (Moura M60AD)', termo: 'bateria 60ah moura m60ad' },
        { anos: [2020, 2026], motor: /start|diamond|platinum/i, rotulo: '60Ah AGM start-stop (Moura MA60AD)', termo: 'bateria 60ah agm moura ma60ad' } ] },
    { marca: /fiat/i, modelo: /argo|cronos/i, opcoes: [
        { anos: [2018, 2026], motor: /start|automatico|automático|gsr/i, rotulo: '60Ah EFB start-stop (Moura MF60AD)', termo: 'bateria 60ah efb moura mf60ad' },
        { anos: [2020, 2026], motor: /manual/i, rotulo: '50Ah convencional (Moura M50ED)', termo: 'bateria 50ah moura m50ed' } ] },
    { marca: /fiat/i, modelo: /mobi/i, opcoes: [
        { anos: [2017, 2020], rotulo: '60Ah convencional (Moura M60AD)', termo: 'bateria 60ah moura m60ad' },
        { anos: [2021, 2024], rotulo: '60Ah EFB (Moura MF60AD)', termo: 'bateria 60ah efb moura mf60ad' } ] },
    { marca: /fiat/i, modelo: /\buno\b/i, opcoes: [
        { anos: [2011, 2021], motor: /firefly|evolution/i, rotulo: '60Ah EFB start-stop (Moura MF60AD)', termo: 'bateria 60ah efb moura mf60ad' },
        { anos: [2011, 2021], rotulo: '60Ah convencional c/ ar (Moura M60AD)', termo: 'bateria 60ah moura m60ad' } ] },
    { marca: /volkswagen|vw/i, modelo: /polo|virtus/i, opcoes: [
        { anos: [2018, 2026], motor: /gts/i, rotulo: '60Ah EFB (Moura MF60AD)', termo: 'bateria 60ah efb moura mf60ad' },
        { anos: [2018, 2026], motor: /tsi|start/i, rotulo: '50Ah EFB start-stop (Moura MF50ED) — confira a etiqueta, há divergência 50/60', termo: 'bateria 50ah efb moura mf50ed' } ] },
    { marca: /volkswagen|vw/i, modelo: /gol|voyage|saveiro/i, opcoes: [
        { anos: [2009, 2015], rotulo: '60Ah convencional caixa baixa (Moura M60GD)', termo: 'bateria 60ah moura m60gd' },
        { anos: [2016, 2023], rotulo: '50Ah convencional caixa alta (Moura M50ED)', termo: 'bateria 50ah moura m50ed' } ] },
    { marca: /toyota/i, modelo: /corolla(?!.*cross)/i, opcoes: [
        { anos: [2015, 2026], rotulo: '50Ah convencional (Moura M50ED) — algumas versões 60Ah, confira a etiqueta', termo: 'bateria 50ah moura m50ed' } ] },
    { marca: /honda/i, modelo: /civic/i, opcoes: [
        { anos: [2017, 2021], motor: /2\.0/i, rotulo: '60Ah convencional (Moura M60AD)', termo: 'bateria 60ah moura m60ad' } ] },
    { marca: /renault/i, modelo: /kwid/i, opcoes: [
        { anos: [2018, 2022], rotulo: '50Ah convencional (Moura M50ED)', termo: 'bateria 50ah moura m50ed' },
        { anos: [2023, 2026], rotulo: '60Ah EFB start-stop (Moura MF60AD)', termo: 'bateria 60ah efb moura mf60ad' } ] },
    { marca: /renault/i, modelo: /sandero|logan/i, opcoes: [
        { anos: [2015, 2016], rotulo: '60Ah convencional (Moura M60AD)', termo: 'bateria 60ah moura m60ad' },
        { anos: [2017, 2026], rotulo: '60Ah EFB (Moura MF60AD)', termo: 'bateria 60ah efb moura mf60ad' } ] },
    { marca: /jeep/i, modelo: /renegade/i, opcoes: [
        { anos: [2017, 2026], motor: /turbo|start|evo/i, rotulo: '72Ah EFB (Moura MF72LD)', termo: 'bateria 72ah efb moura mf72ld' },
        { anos: [2016, 2026], rotulo: '72/75Ah caixa longa — confira a etiqueta', termo: 'bateria 75ah moura m75ld' } ] },
    { marca: /fiat/i, modelo: /strada/i, opcoes: [
        { anos: [2020, 2026], motor: /1\.0|1\.3/i, rotulo: '60Ah EFB (Moura MF60AD)', termo: 'bateria 60ah efb moura mf60ad' },
        { anos: [2020, 2026], motor: /1\.4/i, rotulo: '50Ah convencional (Moura M50ED)', termo: 'bateria 50ah moura m50ed' } ] },
    { marca: /volkswagen|vw/i, modelo: /t-?cross|nivus/i, opcoes: [
        { anos: [2019, 2026], motor: /1\.0/i, rotulo: '50Ah EFB start-stop (Moura MF50ED) — sem start-stop, convencional', termo: 'bateria 50ah efb moura mf50ed' },
        { anos: [2019, 2026], motor: /1\.4/i, rotulo: '60Ah EFB (Moura MF60AD)', termo: 'bateria 60ah efb moura mf60ad' } ] },
    { marca: /hyundai/i, modelo: /creta/i, opcoes: [
        { anos: [2022, 2026], rotulo: '60Ah AGM (Moura MA60AD)', termo: 'bateria 60ah agm moura ma60ad' },
        { anos: [2017, 2021], rotulo: 'Varia: 60Ah convencional/EFB/AGM ou 75Ah — confira a etiqueta', termo: 'bateria 60ah creta' } ] },
    { marca: /chevrolet|gm/i, modelo: /tracker/i, opcoes: [
        { anos: [2020, 2026], rotulo: '60Ah EFB start-stop (Moura MF60AD) — confira a etiqueta', termo: 'bateria 60ah efb moura mf60ad' } ] },
    { marca: /jeep|fiat/i, modelo: /compass|toro/i, opcoes: [
        { anos: [2016, 2026], rotulo: '72Ah EFB start-stop (Moura MF72LD); diesel antigo sem start-stop: 75Ah convencional', termo: 'bateria 72ah efb moura mf72ld' } ] },
    { marca: /fiat/i, modelo: /pulse|fastback/i, opcoes: [
        { anos: [2021, 2026], motor: /manual/i, rotulo: '50Ah convencional (Moura M50ED)', termo: 'bateria 50ah moura m50ed' },
        { anos: [2021, 2026], rotulo: '60Ah EFB (Moura MF60AD)', termo: 'bateria 60ah efb moura mf60ad' } ] },
    { marca: /nissan/i, modelo: /kicks/i, opcoes: [
        { anos: [2016, 2025], rotulo: 'Convencional 50/60Ah — catálogos divergem, confira a etiqueta', termo: 'bateria kicks 60ah' } ] },
    { marca: /honda/i, modelo: /hr-?v/i, opcoes: [
        { anos: [2015, 2026], rotulo: '60Ah convencional caixa alta (Moura M60AD)', termo: 'bateria 60ah moura m60ad' } ] },
    { marca: /toyota/i, modelo: /corolla.*cross/i, opcoes: [
        { anos: [2021, 2026], rotulo: '50Ah convencional (Moura M50ED)', termo: 'bateria 50ah moura m50ed' } ] },
    { marca: /toyota/i, modelo: /hilux|sw4/i, opcoes: [
        { anos: [2017, 2026], rotulo: '75Ah convencional (Moura M75LD)', termo: 'bateria 75ah moura m75ld' } ] },
    { marca: /mitsubishi/i, modelo: /eclipse/i, opcoes: [
        { anos: [2018, 2026], rotulo: '60Ah convencional ou EFB start-stop — confira a etiqueta', termo: 'bateria 60ah eclipse cross' } ] },
    { marca: /mitsubishi/i, modelo: /outlander/i, opcoes: [
        { anos: [2014, 2024], motor: /2\.0/i, rotulo: '60-70Ah convencional — confira a etiqueta', termo: 'bateria 70ah outlander' },
        { anos: [2014, 2018], motor: /3\.0|v6/i, rotulo: '75-80Ah convencional (V6)', termo: 'bateria 75ah outlander v6' },
        { anos: [2014, 2020], motor: /diesel/i, rotulo: '90Ah convencional (diesel)', termo: 'bateria 90ah outlander diesel' } ] },
    { marca: /mitsubishi/i, modelo: /l200|triton/i, opcoes: [
        { anos: [2017, 2026], motor: /diesel/i, rotulo: '90Ah convencional ou 72Ah EFB start-stop — confira a etiqueta', termo: 'bateria 90ah l200 triton diesel' },
        { anos: [2017, 2024], motor: /flex/i, rotulo: '75Ah convencional (flex)', termo: 'bateria 75ah l200 flex' } ] },
    { marca: /subaru/i, modelo: /forester|\bxv\b|crosstrek/i, opcoes: [
        { anos: [2019, 2026], rotulo: '60Ah EFB start-stop (Moura MF60AD)', termo: 'bateria 60ah efb moura mf60ad' },
        { anos: [2011, 2018], rotulo: '60Ah convencional caixa baixa (Moura M60GD)', termo: 'bateria 60ah moura m60gd' } ] }
];
// Correia dentada x corrente — Gates/Dayco/Continental e manuais (dez/2026).
// rotulo começando com CORRENTE = não indicar correia.
const APLICACOES_CORREIA = [
    { marca: /chevrolet|gm/i, modelo: /onix/i, opcoes: [
        { anos: [2013, 2019], rotulo: 'Correia 111 dentes (Gates KS303) — troca 60.000 km', termo: 'kit correia dentada 111 dentes gates ks303' },
        { anos: [2020, 2026], rotulo: 'Correia banhada a óleo 137 dentes — troca 240.000 km/15 anos', termo: 'correia dentada banhada oleo 137 dentes continental ct1227' } ] },
    { marca: /hyundai/i, modelo: /hb20/i, opcoes: [
        { anos: [2013, 2026], rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' } ] },
    { marca: /fiat/i, modelo: /argo|cronos/i, opcoes: [
        { anos: [2018, 2026], rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' } ] },
    { marca: /fiat/i, modelo: /mobi/i, opcoes: [
        { anos: [2017, 2026], motor: /firefly/i, rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' },
        { anos: [2017, 2024], rotulo: 'Correia 129 dentes Fire Evo (Gates KS210) — troca 60.000 km/4 anos', termo: 'kit correia dentada 129 dentes gates ks210' } ] },
    { marca: /fiat/i, modelo: /\buno\b/i, opcoes: [
        { anos: [2011, 2021], motor: /firefly|1\.3/i, rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' },
        { anos: [2011, 2021], rotulo: 'Correia 129 dentes Fire Evo (Gates KS210) — troca 60.000 km/3 anos', termo: 'kit correia dentada 129 dentes gates ks210' } ] },
    { marca: /volkswagen|vw/i, modelo: /polo|virtus/i, opcoes: [
        { anos: [2018, 2026], rotulo: 'Correia 163 dentes EA211 (Gates KS115) — troca 120.000 km/4,5 anos', termo: 'kit correia dentada 163 dentes gates ks115' } ] },
    { marca: /volkswagen|vw/i, modelo: /gol|voyage|saveiro/i, opcoes: [
        { anos: [2009, 2023], motor: /8v|ea111/i, rotulo: 'Correia 135 dentes EA111 8v (Gates KS104) — troca 60.000 km/3 anos', termo: 'kit correia dentada 135 dentes gates ks104' },
        { anos: [2014, 2023], motor: /16v|msi|12v|ea211/i, rotulo: 'Correia 163 dentes EA211 (Gates KS115) — troca 120.000 km/4,5 anos', termo: 'kit correia dentada 163 dentes gates ks115' } ] },
    { marca: /toyota/i, modelo: /corolla(?!.*cross)/i, opcoes: [
        { anos: [2015, 2026], rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' } ] },
    { marca: /honda/i, modelo: /civic/i, opcoes: [
        { anos: [2017, 2021], rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' } ] },
    { marca: /renault/i, modelo: /kwid/i, opcoes: [
        { anos: [2018, 2026], rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' } ] },
    { marca: /renault/i, modelo: /sandero|logan/i, opcoes: [
        { anos: [2017, 2026], motor: /sce|1\.0|1\.6/i, rotulo: 'CORRENTE de comando (SCe) — sem correia dentada', termo: '' },
        { anos: [2015, 2022], motor: /\brs\b|2\.0/i, rotulo: 'Correia 126 dentes RS 2.0 (Gates KS709)', termo: 'kit correia dentada 126 dentes gates ks709' },
        { anos: [2015, 2016], rotulo: 'Correia 95/96 dentes (pré-SCe) — confirme o motor', termo: 'kit correia dentada gates sandero logan' } ] },
    { marca: /jeep/i, modelo: /renegade/i, opcoes: [
        { anos: [2016, 2021], motor: /diesel|2\.0/i, rotulo: 'Correia 199 dentes diesel (Gates KS228)', termo: 'kit correia dentada 199 dentes gates ks228' },
        { anos: [2016, 2026], rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' } ] },
    { marca: /fiat/i, modelo: /strada/i, opcoes: [
        { anos: [2020, 2026], motor: /1\.3|1\.0|turbo/i, rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' },
        { anos: [2020, 2026], motor: /1\.4/i, rotulo: 'Correia 129 dentes Fire Evo — troca 60.000 km/4 anos', termo: 'kit correia dentada 129 dentes gates' } ] },
    { marca: /volkswagen|vw/i, modelo: /t-?cross|nivus/i, opcoes: [
        { anos: [2019, 2026], rotulo: 'Correia 163 dentes EA211 (Gates KS115) — troca 120.000 km/4,5 anos', termo: 'kit correia dentada 163 dentes gates ks115' } ] },
    { marca: /hyundai/i, modelo: /creta/i, opcoes: [
        { anos: [2017, 2026], rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' } ] },
    { marca: /chevrolet|gm/i, modelo: /tracker/i, opcoes: [
        { anos: [2020, 2026], rotulo: 'Correia banhada a óleo 137 dentes — manual GM 240.000 km/15 anos', termo: 'correia dentada banhada oleo 137 dentes dayco' } ] },
    { marca: /jeep|fiat/i, modelo: /compass|toro/i, opcoes: [
        { anos: [2016, 2026], motor: /diesel|2\.0d/i, rotulo: 'Correia 199 dentes (diesel) — troca pelo menor intervalo: 80.000 km/4 anos', termo: 'kit correia dentada 199 dentes dayco ktb759' },
        { anos: [2016, 2026], rotulo: 'CORRENTE de comando — sem correia dentada (flex/T270)', termo: '' } ] },
    { marca: /fiat/i, modelo: /pulse|fastback|kicks|hr-?v/i, opcoes: [
        { anos: [2015, 2026], rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' } ] },
    { marca: /nissan|honda/i, modelo: /kicks|hr-?v/i, opcoes: [
        { anos: [2015, 2026], rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' } ] },
    { marca: /toyota/i, modelo: /corolla.*cross|hilux|sw4/i, opcoes: [
        { anos: [2016, 2026], rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' } ] },
    { marca: /mitsubishi/i, modelo: /eclipse/i, opcoes: [
        { anos: [2018, 2026], rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' } ] },
    { marca: /mitsubishi/i, modelo: /outlander/i, opcoes: [
        { anos: [2014, 2018], motor: /3\.0|v6/i, rotulo: 'Correia 179 dentes (3.0 V6) — troca 100.000 km', termo: 'correia dentada 179 dentes gates 5647xs' },
        { anos: [2014, 2026], rotulo: 'CORRENTE de comando — sem correia dentada (2.0/diesel/PHEV)', termo: '' } ] },
    { marca: /mitsubishi/i, modelo: /l200|triton/i, opcoes: [
        { anos: [2017, 2026], motor: /diesel/i, rotulo: 'CORRENTE de comando — sem correia dentada (diesel)', termo: '' },
        { anos: [2017, 2024], motor: /flex/i, rotulo: 'Correia dentada (2.4 flex, kit Gates KS618)', termo: 'kit correia dentada gates ks618 l200 flex' } ] },
    { marca: /subaru/i, modelo: /forester|\bxv\b|crosstrek/i, opcoes: [
        { anos: [2011, 2026], rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' } ] }
];
function _opcoesDaBase(base, veiculo) {
    if (!veiculo) return null;
    const entrada = base.find(a => a.marca.test(veiculo.marca || '') && a.modelo.test(veiculo.modelo || ''));
    if (!entrada) return null;
    const ano = parseInt(veiculo.ano, 10) || 0;
    const motor = String(veiculo.motor || '') + ' ' + String(veiculo.modelo || '');
    let opcoes = entrada.opcoes.filter(o => !ano || (ano >= o.anos[0] && ano <= o.anos[1]));
    const comMotor = opcoes.filter(o => o.motor && o.motor.test(motor));
    if (comMotor.length) opcoes = comMotor;
    return opcoes.length ? opcoes : null;
}
function opcoesBateriaVeiculo(v) { return _opcoesDaBase(APLICACOES_BATERIA, v); }
function opcoesCorreiaVeiculo(v) { return _opcoesDaBase(APLICACOES_CORREIA, v); }
