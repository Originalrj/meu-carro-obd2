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
        { anos: [2011, 2026], rotulo: 'Ventilado 293mm', termo: 'disco freio dianteiro ventilado 293mm fremax bd4702' } ] },
    { marca: /ford/i, modelo: /\bka\b/i, opcoes: [ { anos: [2015, 2021], rotulo: 'Ventilado 258mm', termo: 'disco freio dianteiro ventilado 258mm fremax bd5636' } ] },
    { marca: /chevrolet|gm/i, modelo: /prisma/i, opcoes: [ { anos: [2013, 2019], rotulo: 'Ventilado 240mm', termo: 'disco freio dianteiro ventilado 240mm fremax bd3545' } ] },
    { marca: /chevrolet|gm/i, modelo: /onix plus/i, opcoes: [ { anos: [2019, 2026], rotulo: 'Ventilado 256mm', termo: 'disco freio dianteiro ventilado 256mm fremax bd3548' } ] },
    { marca: /toyota/i, modelo: /etios|yaris/i, opcoes: [ { anos: [2013, 2026], rotulo: 'Ventilado 257mm', termo: 'disco freio dianteiro ventilado 257mm fremax bd2120' } ] },
    { marca: /nissan/i, modelo: /march/i, opcoes: [ { anos: [2011, 2020], rotulo: 'Ventilado 260mm', termo: 'disco freio dianteiro ventilado 260mm fremax bd4740' } ] },
    { marca: /nissan/i, modelo: /versa/i, opcoes: [ { anos: [2012, 2020], rotulo: 'Ventilado 260mm', termo: 'disco freio dianteiro ventilado 260mm fremax bd4740' }, { anos: [2021, 2026], rotulo: 'Ventilado 258mm (novo Versa)', termo: 'disco freio dianteiro ventilado 258mm versa' } ] },
    { marca: /volkswagen|vw/i, modelo: /fox/i, opcoes: [ { anos: [2004, 2022], rotulo: 'Ventilado 239mm (aro 14 — meça)', termo: 'disco freio dianteiro ventilado 239mm fremax bd5308' }, { anos: [2004, 2022], rotulo: 'Ventilado 256mm (aro 15 — meça)', termo: 'disco freio dianteiro ventilado 256mm fremax bd5602' }, { anos: [2014, 2022], rotulo: 'Ventilado 280mm (meça antes)', termo: 'disco freio dianteiro ventilado 280mm fremax bd9619' } ] },
    { marca: /chevrolet|gm/i, modelo: /spin/i, opcoes: [ { anos: [2013, 2016], rotulo: 'Ventilado 256mm esp. 24mm (c/ ABS)', termo: 'disco freio dianteiro ventilado 256mm fremax bd3547' }, { anos: [2017, 2026], rotulo: 'Ventilado 256mm esp. 22mm', termo: 'disco freio dianteiro ventilado 256mm fremax bd3548' } ] },
    { marca: /chevrolet|gm/i, modelo: /cobalt/i, opcoes: [ { anos: [2012, 2020], rotulo: 'Ventilado 240mm (sem ABS — confira)', termo: 'disco freio dianteiro ventilado 240mm fremax bd3545' }, { anos: [2012, 2020], rotulo: 'Ventilado 256mm (com ABS — confira)', termo: 'disco freio dianteiro ventilado 256mm fremax bd3547' } ] },
    { marca: /honda/i, modelo: /city|fit/i, opcoes: [ { anos: [2015, 2026], rotulo: 'Ventilado 262mm', termo: 'disco freio dianteiro ventilado 262mm fremax bd1256' } ] },
    { marca: /renault/i, modelo: /duster|oroch/i, opcoes: [ { anos: [2012, 2026], rotulo: 'Ventilado 269mm (meça — há 280mm)', termo: 'disco freio dianteiro ventilado 269mm fremax bd4009' }, { anos: [2012, 2026], rotulo: 'Ventilado 280mm (meça — há 269mm)', termo: 'disco freio dianteiro ventilado 280mm fremax bd4022' } ] },
    { marca: /chevrolet|gm/i, modelo: /montana/i, opcoes: [ { anos: [2023, 2026], rotulo: 'Ventilado 276mm', termo: 'disco freio dianteiro ventilado 276mm fremax bd1573' } ] },
    { marca: /chevrolet|gm/i, modelo: /s10/i, opcoes: [ { anos: [2012, 2016], rotulo: 'Ventilado 300mm', termo: 'disco freio dianteiro ventilado 300mm fremax bd3970' }, { anos: [2017, 2026], rotulo: 'Ventilado 300mm', termo: 'disco freio dianteiro ventilado 300mm fremax bd3974' } ] },
    { marca: /ford/i, modelo: /ranger/i, opcoes: [ { anos: [2013, 2023], rotulo: 'Ventilado 302mm', termo: 'disco freio dianteiro ventilado 302mm fremax bd7916' }, { anos: [2024, 2026], motor: /v6|raptor/i, rotulo: 'Ventilado 341mm (V6/Raptor)', termo: 'disco freio dianteiro ventilado 341mm hipper hf253' } ] },
    { marca: /volkswagen|vw/i, modelo: /amarok/i, opcoes: [ { anos: [2010, 2026], motor: /2\.0/i, rotulo: 'Ventilado 303mm (2.0)', termo: 'disco freio dianteiro ventilado 303mm fremax bd6382' }, { anos: [2018, 2026], motor: /v6|3\.0/i, rotulo: 'Ventilado 332mm (V6)', termo: 'disco freio dianteiro ventilado 332mm fremax bd6384' } ] },
    { marca: /nissan/i, modelo: /frontier/i, opcoes: [ { anos: [2017, 2026], rotulo: 'Ventilado 296mm (meça — há 320mm)', termo: 'disco freio dianteiro ventilado 296mm fremax bd4198' }, { anos: [2017, 2026], rotulo: 'Ventilado 320mm (meça — há 296mm)', termo: 'disco freio dianteiro ventilado 320mm fremax bd4189' } ] },
    { marca: /volkswagen|vw/i, modelo: /taos/i, opcoes: [ { anos: [2021, 2026], rotulo: 'Ventilado 312mm (ficha VW — há 288mm, meça)', termo: 'disco freio dianteiro ventilado 312mm fremax bd5618' }, { anos: [2021, 2026], rotulo: 'Ventilado 288mm (meça antes)', termo: 'disco freio dianteiro ventilado 288mm fremax bd5615' } ] },
    { marca: /volkswagen|vw/i, modelo: /tiguan/i, opcoes: [ { anos: [2018, 2026], rotulo: 'Ventilado 314mm (meça — há 340mm)', termo: 'disco freio dianteiro ventilado 314mm fremax bd5621' }, { anos: [2018, 2026], motor: /2\.0/i, rotulo: 'Ventilado 340mm (2.0 — meça)', termo: 'disco freio dianteiro ventilado 340mm fremax bd6085' } ] },
    { marca: /ford/i, modelo: /territory/i, opcoes: [ { anos: [2020, 2026], rotulo: 'Ventilado (Fremax BD0298 — confirme o diâmetro)', termo: 'disco freio dianteiro ventilado fremax bd0298 territory' } ] },
    { marca: /byd/i, modelo: /dolphin/i, opcoes: [ { anos: [2023, 2026], rotulo: 'Ventilado 255mm (GS)', termo: 'disco freio dianteiro ventilado 255mm fremax bd5828' } ] },
    { marca: /byd/i, modelo: /song/i, opcoes: [ { anos: [2023, 2026], rotulo: 'Ventilado (Fremax BD5829 — confirme)', termo: 'disco freio dianteiro ventilado fremax bd5829 song plus' } ] },
    { marca: /gwm/i, modelo: /haval/i, opcoes: [ { anos: [2023, 2026], rotulo: 'Ventilado 320/328mm — confirme antes', termo: 'disco freio dianteiro ventilado haval h6 fremax bd4134' } ] },
    { marca: /chery/i, modelo: /tiggo/i, opcoes: [ { anos: [2019, 2026], rotulo: 'Ventilado 308mm (5X/7/8 1.5-1.6)', termo: 'disco freio dianteiro ventilado 308mm fremax bd4437' } ] },
    { marca: /kia/i, modelo: /cerato/i, opcoes: [ { anos: [2013, 2019], motor: /1\.6/i, rotulo: 'Ventilado 280mm (1.6)', termo: 'disco freio dianteiro ventilado 280mm fremax bd5182' }, { anos: [2009, 2019], motor: /2\.0/i, rotulo: 'Ventilado 280mm (2.0)', termo: 'disco freio dianteiro ventilado 280mm fremax bd5158' } ] },
    { marca: /kia|hyundai/i, modelo: /sportage|tucson/i, opcoes: [ { anos: [2011, 2016], rotulo: 'Ventilado 300mm', termo: 'disco freio dianteiro ventilado 300mm fremax bd0586' }, { anos: [2016, 2022], rotulo: 'Ventilado 305mm', termo: 'disco freio dianteiro ventilado 305mm fremax bd0578' } ] },
    { marca: /mitsubishi/i, modelo: /asx/i, opcoes: [ { anos: [2011, 2022], rotulo: 'Ventilado 294mm', termo: 'disco freio dianteiro ventilado 294mm fremax bd4644' } ] },
    { marca: /mitsubishi/i, modelo: /pajero/i, opcoes: [ { anos: [2019, 2026], motor: /sport/i, rotulo: 'Ventilado 320mm (Sport 2019+)', termo: 'disco freio dianteiro ventilado 320mm fremax bd9996' }, { anos: [2008, 2021], motor: /full/i, rotulo: 'Ventilado 290/332mm (Full — meça)', termo: 'disco freio dianteiro ventilado pajero full fremax' } ] },
    { marca: /suzuki/i, modelo: /jimny/i, opcoes: [ { anos: [2013, 2026], rotulo: 'Sólido 290mm (1.3) / 287mm Sierra — confirme', termo: 'disco freio dianteiro ventilado 290mm fremax bd6970' } ] },
    { marca: /peugeot/i, modelo: /208/i, opcoes: [ { anos: [2020, 2026], rotulo: 'Ventilado 266mm (meça — há 283mm)', termo: 'disco freio dianteiro ventilado 266mm fremax bd4750' }, { anos: [2020, 2026], rotulo: 'Ventilado 283mm (meça antes)', termo: 'disco freio dianteiro ventilado 283mm fremax bd4752' } ] },
    { marca: /citroen|citroën/i, modelo: /c3/i, opcoes: [ { anos: [2022, 2026], rotulo: 'Ventilado 252mm', termo: 'disco freio dianteiro ventilado 252mm fremax bd4761' } ] },
    { marca: /citroen|citroën/i, modelo: /cactus/i, opcoes: [ { anos: [2019, 2026], rotulo: '266mm (meça — há 283mm)', termo: 'disco freio dianteiro ventilado 266mm fremax bd4750' }, { anos: [2019, 2026], rotulo: 'Ventilado 283mm (meça antes)', termo: 'disco freio dianteiro ventilado 283mm fremax bd4752' } ] },
    { marca: /renault/i, modelo: /captur/i, opcoes: [ { anos: [2017, 2024], motor: /1\.6/i, rotulo: 'Ventilado 269mm (1.6)', termo: 'disco freio dianteiro ventilado 269mm fremax bd4009' }, { anos: [2017, 2024], motor: /2\.0|1\.3/i, rotulo: 'Ventilado 280mm (2.0)', termo: 'disco freio dianteiro ventilado 280mm fremax bd4022' } ] },
    { marca: /fiat/i, modelo: /fiorino/i, opcoes: [ { anos: [2014, 2026], rotulo: 'Ventilado 257mm', termo: 'disco freio dianteiro ventilado 257mm fremax bd1650' } ] }
];
// Retorna as opções compatíveis com o veículo (ano + motor quando o
// discriminador existe). 1 opção sem incerteza = certeza; várias ou
// incerteza (ano/motor não informados) = variação a confirmar; motor
// informado que não casa nenhuma opção = null (não indicar peça errada).
function opcoesDiscoVeiculo(veiculo) { return _opcoesDaBase(APLICACOES_DISCO, veiculo); }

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
        { anos: [2011, 2021], rotulo: 'Tokico Cobreq N-1477 (confirme o formato)', termo: 'pastilha freio dianteira tokico cobreq n-1477 subaru' } ] },
    { marca: /ford/i, modelo: /\bka\b/i, opcoes: [ { anos: [2015, 2021], rotulo: 'Lucas Cobreq N-1465 (há N-2175 — confirme)', termo: 'pastilha freio dianteira lucas cobreq n-1465' } ] },
    { marca: /chevrolet|gm/i, modelo: /prisma/i, opcoes: [ { anos: [2013, 2019], rotulo: 'Teves Cobreq N-367', termo: 'pastilha freio dianteira teves cobreq n-367' } ] },
    { marca: /chevrolet|gm/i, modelo: /onix plus/i, opcoes: [ { anos: [2019, 2026], rotulo: 'TRW Cobreq N-2092', termo: 'pastilha freio dianteira trw cobreq n-2092' } ] },
    { marca: /toyota/i, modelo: /etios|yaris/i, opcoes: [ { anos: [2013, 2026], rotulo: 'Akebono Cobreq N-1483', termo: 'pastilha freio dianteira akebono cobreq n-1483' } ] },
    { marca: /nissan/i, modelo: /march/i, opcoes: [ { anos: [2011, 2020], rotulo: 'Sumitomo Cobreq N-1426', termo: 'pastilha freio dianteira sumitomo cobreq n-1426' } ] },
    { marca: /nissan/i, modelo: /versa/i, opcoes: [ { anos: [2012, 2020], rotulo: 'Sumitomo Cobreq N-1426', termo: 'pastilha freio dianteira sumitomo cobreq n-1426' }, { anos: [2021, 2026], rotulo: 'Akebono Cobreq N-2036', termo: 'pastilha freio dianteira akebono cobreq n-2036' } ] },
    { marca: /volkswagen|vw/i, modelo: /fox/i, opcoes: [ { anos: [2004, 2022], rotulo: 'Teves Cobreq N-252', termo: 'pastilha freio dianteira teves cobreq n-252' } ] },
    { marca: /chevrolet|gm/i, modelo: /spin/i, opcoes: [ { anos: [2013, 2016], rotulo: 'Cobreq N-378', termo: 'pastilha freio dianteira cobreq n-378' }, { anos: [2017, 2026], rotulo: 'Cobreq N-305', termo: 'pastilha freio dianteira cobreq n-305' } ] },
    { marca: /chevrolet|gm/i, modelo: /cobalt/i, opcoes: [ { anos: [2012, 2020], rotulo: 'Teves Cobreq N-367 (confirme ABS/ano)', termo: 'pastilha freio dianteira teves cobreq n-367' } ] },
    { marca: /honda/i, modelo: /city|fit/i, opcoes: [ { anos: [2015, 2026], rotulo: 'Cobreq N-1767', termo: 'pastilha freio dianteira cobreq n-1767' } ] },
    { marca: /renault/i, modelo: /duster|oroch|captur/i, opcoes: [ { anos: [2012, 2026], motor: /1\.6/i, rotulo: 'Lucas/TRW Cobreq N-456 (1.6)', termo: 'pastilha freio dianteira cobreq n-456' }, { anos: [2012, 2026], motor: /2\.0|1\.3/i, rotulo: 'Teves Cobreq N-453 (2.0/1.3T)', termo: 'pastilha freio dianteira teves cobreq n-453' } ] },
    { marca: /chevrolet|gm/i, modelo: /montana/i, opcoes: [ { anos: [2023, 2026], rotulo: 'TRW Cobreq N-2095', termo: 'pastilha freio dianteira trw cobreq n-2095' } ] },
    { marca: /chevrolet|gm/i, modelo: /s10/i, opcoes: [ { anos: [2012, 2016], rotulo: 'Cobreq N-390', termo: 'pastilha freio dianteira cobreq n-390' }, { anos: [2017, 2026], rotulo: 'Akebono Cobreq N-2049', termo: 'pastilha freio dianteira akebono cobreq n-2049' } ] },
    { marca: /ford/i, modelo: /ranger/i, opcoes: [ { anos: [2013, 2022], rotulo: 'Bosch Cobreq N-197', termo: 'pastilha freio dianteira bosch cobreq n-197' } ] },
    { marca: /volkswagen|vw/i, modelo: /amarok/i, opcoes: [ { anos: [2010, 2026], motor: /2\.0/i, rotulo: 'Bosch Cobreq N-293 (2.0)', termo: 'pastilha freio dianteira bosch cobreq n-293' }, { anos: [2018, 2026], motor: /v6|3\.0/i, rotulo: 'Cobreq N-2084 (V6)', termo: 'pastilha freio dianteira cobreq n-2084' } ] },
    { marca: /nissan/i, modelo: /frontier/i, opcoes: [ { anos: [2017, 2026], rotulo: 'Akebono Cobreq N-2090', termo: 'pastilha freio dianteira akebono cobreq n-2090' } ] },
    { marca: /volkswagen|vw/i, modelo: /taos/i, opcoes: [ { anos: [2021, 2026], rotulo: 'TRW/Girling Cobreq N-298', termo: 'pastilha freio dianteira cobreq n-298' } ] },
    { marca: /volkswagen|vw/i, modelo: /tiguan/i, opcoes: [ { anos: [2018, 2026], rotulo: 'TRW/Girling Cobreq N-2009', termo: 'pastilha freio dianteira cobreq n-2009' } ] },
    { marca: /byd/i, modelo: /dolphin/i, opcoes: [ { anos: [2023, 2026], rotulo: 'Cobreq N-2290C cerâmica', termo: 'pastilha freio dianteira cobreq n-2290c dolphin' } ] },
    { marca: /byd/i, modelo: /song/i, opcoes: [ { anos: [2023, 2026], rotulo: 'Cobreq N-2293C cerâmica', termo: 'pastilha freio dianteira cobreq n-2293c song' } ] },
    { marca: /gwm/i, modelo: /haval/i, opcoes: [ { anos: [2023, 2026], rotulo: 'Cobreq N-2281C (confirme)', termo: 'pastilha freio dianteira cobreq n-2281c haval' } ] },
    { marca: /chery/i, modelo: /tiggo/i, opcoes: [ { anos: [2019, 2026], rotulo: 'TRW GDB9141', termo: 'pastilha freio dianteira trw gdb9141 tiggo' } ] },
    { marca: /kia/i, modelo: /cerato/i, opcoes: [ { anos: [2009, 2013], rotulo: 'Mando Cobreq N-1247', termo: 'pastilha freio dianteira mando cobreq n-1247' } ] },
    { marca: /kia|hyundai/i, modelo: /sportage|tucson/i, opcoes: [ { anos: [2011, 2016], rotulo: 'Cobreq N-1751', termo: 'pastilha freio dianteira cobreq n-1751' }, { anos: [2016, 2022], rotulo: 'Akebono Cobreq N-2060', termo: 'pastilha freio dianteira akebono cobreq n-2060' } ] },
    { marca: /mitsubishi/i, modelo: /asx/i, opcoes: [ { anos: [2011, 2022], rotulo: 'Akebono/Sumitomo Cobreq N-1446', termo: 'pastilha freio dianteira cobreq n-1446' } ] },
    { marca: /mitsubishi/i, modelo: /pajero/i, opcoes: [ { anos: [2019, 2026], motor: /sport/i, rotulo: 'Sumitomo Cobreq N-1467 (Sport)', termo: 'pastilha freio dianteira sumitomo cobreq n-1467' }, { anos: [2008, 2021], motor: /full/i, rotulo: 'Sumitomo Cobreq N-1375 (Full)', termo: 'pastilha freio dianteira sumitomo cobreq n-1375' } ] },
    { marca: /suzuki/i, modelo: /jimny/i, opcoes: [ { anos: [2013, 2022], rotulo: 'Sumitomo Cobreq N-1312 (1.3)', termo: 'pastilha freio dianteira sumitomo cobreq n-1312' } ] },
    { marca: /peugeot/i, modelo: /208/i, opcoes: [ { anos: [2020, 2026], rotulo: 'Confirme o sistema: Teves N-598 / Bosch N-1166 / N-1168', termo: 'pastilha freio dianteira 208 cobreq' } ] },
    { marca: /citroen|citroën/i, modelo: /c3/i, opcoes: [ { anos: [2022, 2026], rotulo: 'Cobreq N-2152', termo: 'pastilha freio dianteira cobreq n-2152' } ] },
    { marca: /citroen|citroën/i, modelo: /cactus/i, opcoes: [ { anos: [2019, 2026], rotulo: 'Bosch/Girling Cobreq N-1168', termo: 'pastilha freio dianteira cobreq n-1168' } ] },
    { marca: /fiat/i, modelo: /fiorino/i, opcoes: [ { anos: [2014, 2026], rotulo: 'Teves Cobreq N-547 (confirme o pistão)', termo: 'pastilha freio dianteira teves cobreq n-547' } ] }
];
function opcoesPastilhaVeiculo(veiculo) { return _opcoesDaBase(APLICACOES_PASTILHA, veiculo); }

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
        { anos: [2011, 2018], rotulo: '60Ah convencional caixa baixa (Moura M60GD)', termo: 'bateria 60ah moura m60gd' } ] },
    { marca: /ford/i, modelo: /\bka\b/i, opcoes: [ { anos: [2015, 2021], rotulo: '50/60Ah convencional — confira a etiqueta', termo: 'bateria 50ah ka' } ] },
    { marca: /chevrolet|gm/i, modelo: /prisma|onix plus/i, opcoes: [ { anos: [2013, 2026], motor: /manual|1\.0/i, rotulo: '50Ah convencional (Moura M50ED)', termo: 'bateria 50ah moura m50ed' }, { anos: [2020, 2025], motor: /automatico|automático/i, rotulo: '75Ah convencional (Moura M75LD)', termo: 'bateria 75ah moura m75ld' } ] },
    { marca: /toyota/i, modelo: /etios|yaris/i, opcoes: [ { anos: [2013, 2026], rotulo: '50Ah convencional (Moura M50ED)', termo: 'bateria 50ah moura m50ed' } ] },
    { marca: /nissan/i, modelo: /march|versa/i, opcoes: [ { anos: [2011, 2026], rotulo: '50Ah convencional (antigos 60Ah) — confira', termo: 'bateria 50ah nissan' } ] },
    { marca: /volkswagen|vw/i, modelo: /fox/i, opcoes: [ { anos: [2004, 2014], rotulo: '60Ah convencional', termo: 'bateria 60ah fox' }, { anos: [2015, 2022], rotulo: '50Ah convencional', termo: 'bateria 50ah fox' } ] },
    { marca: /chevrolet|gm/i, modelo: /spin|cobalt/i, opcoes: [ { anos: [2012, 2026], rotulo: '50Ah convencional', termo: 'bateria 50ah moura m50ed' } ] },
    { marca: /honda/i, modelo: /city|fit/i, opcoes: [ { anos: [2015, 2026], rotulo: '50Ah convencional', termo: 'bateria 50ah city fit' } ] },
    { marca: /renault/i, modelo: /duster|oroch|captur/i, opcoes: [ { anos: [2012, 2026], motor: /start|1\.3/i, rotulo: '60Ah EFB start-stop (Moura MF60AD)', termo: 'bateria 60ah efb moura mf60ad' }, { anos: [2012, 2020], rotulo: '60Ah convencional', termo: 'bateria 60ah duster' } ] },
    { marca: /chevrolet|gm/i, modelo: /montana/i, opcoes: [ { anos: [2023, 2026], rotulo: '60Ah — confira a etiqueta (EFB ou convencional)', termo: 'bateria 60ah montana' } ] },
    { marca: /chevrolet|gm/i, modelo: /s10/i, opcoes: [ { anos: [2012, 2026], rotulo: '75Ah convencional (Moura M75LD)', termo: 'bateria 75ah moura m75ld' } ] },
    { marca: /ford/i, modelo: /ranger/i, opcoes: [ { anos: [2013, 2022], rotulo: '70/80Ah convencional — confira o ano', termo: 'bateria 80ah ranger' }, { anos: [2023, 2026], rotulo: '80Ah EFB start-stop (Raptor AGM)', termo: 'bateria 80ah efb ranger' } ] },
    { marca: /volkswagen|vw/i, modelo: /amarok/i, opcoes: [ { anos: [2010, 2026], rotulo: '95Ah convencional ou EFB/AGM — confira a etiqueta', termo: 'bateria 95ah amarok' } ] },
    { marca: /nissan/i, modelo: /frontier/i, opcoes: [ { anos: [2017, 2026], rotulo: '75Ah convencional ou 72Ah EFB — confira', termo: 'bateria 75ah frontier' } ] },
    { marca: /volkswagen|vw/i, modelo: /taos/i, opcoes: [ { anos: [2021, 2026], rotulo: '60Ah EFB start-stop', termo: 'bateria 60ah efb taos' } ] },
    { marca: /volkswagen|vw/i, modelo: /tiguan/i, opcoes: [ { anos: [2018, 2026], rotulo: '72Ah EFB start-stop', termo: 'bateria 72ah efb tiguan' } ] },
    { marca: /ford/i, modelo: /territory/i, opcoes: [ { anos: [2020, 2026], rotulo: '72Ah EFB — confira a etiqueta', termo: 'bateria 72ah efb territory' } ] },
    { marca: /byd/i, modelo: /dolphin|song/i, opcoes: [ { anos: [2023, 2026], rotulo: 'Bateria auxiliar 12V — confirme no carro antes', termo: 'bateria auxiliar 12v byd' } ] },
    { marca: /gwm/i, modelo: /haval/i, opcoes: [ { anos: [2023, 2026], rotulo: '60Ah AGM auxiliar', termo: 'bateria 60ah agm haval' } ] },
    { marca: /chery/i, modelo: /tiggo/i, opcoes: [ { anos: [2019, 2026], motor: /start/i, rotulo: '72Ah EFB start-stop', termo: 'bateria 72ah efb tiggo' }, { anos: [2019, 2026], rotulo: '75Ah convencional sem start-stop', termo: 'bateria 75ah tiggo' } ] },
    { marca: /kia|hyundai/i, modelo: /cerato|sportage|tucson/i, opcoes: [ { anos: [2009, 2022], rotulo: '60Ah convencional (Tucson 1.6T 75Ah)', termo: 'bateria 60ah kia hyundai' } ] },
    { marca: /mitsubishi/i, modelo: /asx|pajero/i, opcoes: [ { anos: [2011, 2026], rotulo: '60-90Ah convencional — confira a etiqueta', termo: 'bateria pajero asx' } ] },
    { marca: /suzuki/i, modelo: /jimny/i, opcoes: [ { anos: [2013, 2026], rotulo: '45/50Ah convencional — confira', termo: 'bateria 50ah jimny' } ] },
    { marca: /peugeot|citroen|citroën/i, modelo: /208|c3|cactus/i, opcoes: [ { anos: [2019, 2026], motor: /thp|start/i, rotulo: '60Ah EFB start-stop', termo: 'bateria 60ah efb cactus thp' }, { anos: [2019, 2026], rotulo: '60Ah convencional', termo: 'bateria 60ah peugeot citroen' } ] },
    { marca: /fiat/i, modelo: /fiorino/i, opcoes: [ { anos: [2014, 2019], rotulo: '60Ah convencional', termo: 'bateria 60ah fiorino' }, { anos: [2020, 2026], rotulo: '50Ah convencional', termo: 'bateria 50ah fiorino' } ] }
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
        { anos: [2011, 2026], rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' } ] },
    { marca: /ford/i, modelo: /\bka\b/i, opcoes: [ { anos: [2015, 2021], motor: /1\.0/i, rotulo: 'Correia banhada a óleo 116 dentes (1.0) — 240.000 km/10 anos', termo: 'correia banhada oleo 116 dentes ka' }, { anos: [2015, 2019], motor: /sigma|1\.5/i, rotulo: 'Correia seca 117 dentes (1.5 Sigma) — 160.000 km', termo: 'kit correia dentada 117 dentes ka sigma' } ] },
    { marca: /chevrolet|gm/i, modelo: /prisma/i, opcoes: [ { anos: [2013, 2019], rotulo: 'Correia 111 dentes — troca 60.000 km', termo: 'kit correia dentada 111 dentes gates' } ] },
    { marca: /chevrolet|gm/i, modelo: /onix plus|montana/i, opcoes: [ { anos: [2019, 2026], rotulo: 'Correia banhada a óleo 137 dentes — 240.000 km/15 anos', termo: 'correia banhada oleo 137 dentes' } ] },
    { marca: /toyota|nissan|honda/i, modelo: /etios|yaris|march|versa|city|fit/i, opcoes: [ { anos: [2011, 2026], rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' } ] },
    { marca: /volkswagen|vw/i, modelo: /fox/i, opcoes: [ { anos: [2004, 2022], motor: /ea111|8v/i, rotulo: 'Correia 135 dentes EA111 — 60.000 km', termo: 'kit correia dentada 135 dentes gates' }, { anos: [2014, 2022], motor: /ea211|16v/i, rotulo: 'Correia 163 dentes EA211 — 120.000 km', termo: 'kit correia dentada 163 dentes gates ks115' } ] },
    { marca: /chevrolet|gm/i, modelo: /spin|cobalt/i, opcoes: [ { anos: [2012, 2026], rotulo: 'Correia 111 dentes — troca 60.000 km', termo: 'kit correia dentada 111 dentes gates' } ] },
    { marca: /renault/i, modelo: /duster|oroch|captur/i, opcoes: [ { anos: [2012, 2020], motor: /1\.6|k4m/i, rotulo: 'Correia 132 dentes (1.6 K4M) — 60.000 km/4 anos', termo: 'kit correia dentada 132 dentes duster' }, { anos: [2012, 2020], motor: /2\.0|f4r/i, rotulo: 'Correia 126 dentes (2.0) — 60.000 km/4 anos', termo: 'kit correia dentada 126 dentes duster' }, { anos: [2017, 2026], motor: /sce|tce|1\.3/i, rotulo: 'CORRENTE de comando — sem correia dentada (SCe/TCe)', termo: '' } ] },
    { marca: /chevrolet|gm/i, modelo: /s10/i, opcoes: [ { anos: [2012, 2026], motor: /diesel|2\.8/i, rotulo: 'Correia 167 dentes (diesel 2014+) — confirme o intervalo', termo: 'kit correia dentada 167 dentes s10 diesel' }, { anos: [2012, 2026], motor: /flex|2\.5/i, rotulo: 'CORRENTE de comando — sem correia dentada (flex)', termo: '' } ] },
    { marca: /ford/i, modelo: /ranger/i, opcoes: [ { anos: [2013, 2023], rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' } ] },
    { marca: /volkswagen|vw/i, modelo: /amarok/i, opcoes: [ { anos: [2010, 2026], motor: /2\.0/i, rotulo: 'Correia 160 dentes (2.0 TDI) — 120.000 km', termo: 'kit correia dentada 160 dentes amarok' }, { anos: [2018, 2026], motor: /v6|3\.0/i, rotulo: 'CORRENTE de comando — sem correia dentada (V6)', termo: '' } ] },
    { marca: /nissan/i, modelo: /frontier/i, opcoes: [ { anos: [2017, 2026], rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' } ] },
    { marca: /volkswagen|vw/i, modelo: /taos/i, opcoes: [ { anos: [2021, 2026], rotulo: 'Correia 163 dentes EA211 — 120.000 km/5 anos', termo: 'kit correia dentada 163 dentes gates ks115' } ] },
    { marca: /volkswagen|vw/i, modelo: /tiguan/i, opcoes: [ { anos: [2018, 2026], motor: /1\.4/i, rotulo: 'Correia 163 dentes (1.4) — 120.000 km', termo: 'kit correia dentada 163 dentes gates ks115' }, { anos: [2018, 2026], motor: /2\.0/i, rotulo: 'CORRENTE de comando — sem correia dentada (2.0)', termo: '' } ] },
    { marca: /ford|gwm|chery|byd/i, modelo: /territory|haval|tiggo|song/i, opcoes: [ { anos: [2019, 2026], rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' } ] },
    { marca: /kia|hyundai/i, modelo: /cerato|sportage|tucson/i, opcoes: [ { anos: [2009, 2016], motor: /beta|2\.0/i, rotulo: 'Correia 113 dentes (2.0 Beta) — 60.000 km', termo: 'kit correia dentada 113 dentes cerato' }, { anos: [2013, 2026], motor: /nu|1\.6|turbo/i, rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' } ] },
    { marca: /mitsubishi/i, modelo: /asx/i, opcoes: [ { anos: [2011, 2022], rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' } ] },
    { marca: /mitsubishi/i, modelo: /pajero/i, opcoes: [ { anos: [2008, 2021], motor: /3\.8|v6/i, rotulo: 'Correia 201 dentes (3.8 V6) — ~90.000 km', termo: 'kit correia dentada 201 dentes pajero' }, { anos: [2019, 2026], motor: /2\.4|diesel/i, rotulo: 'CORRENTE de comando — sem correia dentada (2.4 diesel)', termo: '' } ] },
    { marca: /suzuki/i, modelo: /jimny/i, opcoes: [ { anos: [2013, 2022], motor: /1\.3/i, rotulo: 'CORRENTE de comando — sem correia dentada', termo: '' } ] },
    { marca: /peugeot|citroen|citroën/i, modelo: /208|c3|cactus/i, opcoes: [ { anos: [2019, 2026], motor: /1\.6/i, rotulo: 'Correia 134 dentes (1.6) — confirme o intervalo', termo: 'kit correia dentada 134 dentes peugeot' }, { anos: [2020, 2026], motor: /1\.0|thp|turbo/i, rotulo: 'CORRENTE de comando — sem correia dentada (1.0/THP)', termo: '' } ] },
    { marca: /fiat/i, modelo: /fiorino/i, opcoes: [ { anos: [2014, 2026], rotulo: 'Correia 129 dentes — troca 60.000 km', termo: 'kit correia dentada 129 dentes gates' } ] }
];
function _opcoesDaBase(base, veiculo) {
    if (!veiculo) return null;
    const candidatas = base.filter(a => a.marca.test(veiculo.marca || '') && a.modelo.test(veiculo.modelo || ''));
    if (!candidatas.length) return null;
    // Variante mais específica vence: "Onix Plus" casa /onix/ e
    // /onix plus/ — a entrada própria (regex mais longo) é a certa.
    const entrada = candidatas.slice().sort((a, b) => b.modelo.source.length - a.modelo.source.length)[0];
    const ano = parseInt(veiculo.ano, 10) || 0;
    const motorInformado = String(veiculo.motor || '').trim();
    const motor = motorInformado + ' ' + String(veiculo.modelo || '');
    const opcoesAno = ano ? entrada.opcoes.filter(o => ano >= o.anos[0] && ano <= o.anos[1]) : entrada.opcoes.slice();
    if (!opcoesAno.length) return null; // ano fora da base: não indicar
    // Opção sem discriminador de motor é genérica. Com discriminador, só
    // entra se casa; regex negativa ("não é 2.2/RS") só discrimina com
    // motor informado — sem motor, não confirma a variante "comum".
    let opcoes;
    if (motorInformado) {
        opcoes = opcoesAno.filter(o => !o.motor || o.motor.test(motor));
    } else {
        // Sem motor: o modelo pode discriminar (ex.: "Polo GTS"); se não
        // discrimina, todas as variantes de motor são possíveis.
        const positivasModelo = opcoesAno.filter(o => o.motor &&
            !o.motor.source.startsWith('^(?!') && o.motor.test(String(veiculo.modelo || '')));
        opcoes = (positivasModelo.length && !opcoesAno.some(o => !o.motor))
            ? positivasModelo : opcoesAno.slice();
    }
    // Motor informado que não casa nenhuma opção (e sem genérica):
    // não confirmar peça de outro motor.
    if (!opcoes.length) return null;
    // Incerteza: ano desconhecido ou motor desconhecido com variante de
    // motor excluída só por falta de informação — avisar, não confirmar.
    if (!ano) opcoes.incerto = 'ano do veículo não informado';
    else if (!motorInformado && opcoesAno.some(o => o.motor) && opcoes.length === 1) {
        opcoes.incerto = 'motor/versão não informado';
    }
    return opcoes;
}
function opcoesBateriaVeiculo(v) { return _opcoesDaBase(APLICACOES_BATERIA, v); }
function opcoesCorreiaVeiculo(v) { return _opcoesDaBase(APLICACOES_CORREIA, v); }

// Plano de manutenção do fabricante (manuais/revisões oficiais, dez/2026).
// Intervalo em km por item; uso severo = metade (regra geral das montadoras).
const PLANO_FABRICANTE = [
    { marca: /volkswagen|vw/i, modelo: /gol|polo|t-?cross|nivus|virtus|saveiro|voyage/i, itens: {
        'Óleo de Motor': 10000, 'Filtro de Óleo': 10000, 'Filtro de Ar do Motor': 30000,
        'Filtro de Combustível': 10000, 'Jogo de Velas de Ignição': 40000, 'Fluido de Freio DOT4': 40000 } },
    { marca: /fiat/i, modelo: /argo|mobi|strada|pulse|fastback|cronos|uno|fiorino/i, itens: {
        'Óleo de Motor': 10000, 'Filtro de Óleo': 10000, 'Filtro de Ar do Motor': 20000,
        'Filtro de Combustível': 20000, 'Jogo de Velas de Ignição': 40000,
        'Fluido de Freio DOT4': 40000, 'Fluido de Arrefecimento': 240000 } },
    { marca: /fiat|jeep/i, modelo: /toro|renegade|compass/i, itens: {
        'Óleo de Motor': 12000, 'Filtro de Óleo': 12000, 'Filtro de Ar do Motor': 24000,
        'Filtro de Combustível': 12000, 'Jogo de Velas de Ignição': 60000,
        'Fluido de Freio DOT4': 36000, 'Fluido de Arrefecimento': 240000 } },
    { marca: /chevrolet|gm/i, modelo: /onix|prisma|tracker|spin|cobalt|montana/i, itens: {
        'Óleo de Motor': 10000, 'Filtro de Óleo': 10000, 'Filtro de Ar do Motor': 30000,
        'Filtro de Combustível': 10000, 'Jogo de Velas de Ignição': 40000,
        'Fluido de Freio DOT4': 40000, 'Fluido de Arrefecimento': 150000 } },
    { marca: /hyundai/i, modelo: /hb20|creta/i, itens: {
        'Óleo de Motor': 10000, 'Filtro de Óleo': 10000, 'Filtro de Ar do Motor': 40000,
        'Filtro de Combustível': 10000, 'Jogo de Velas de Ignição': 60000 } },
    { marca: /honda/i, modelo: /hr-?v/i, itens: {
        'Óleo de Motor': 10000, 'Filtro de Óleo': 10000, 'Filtro de Ar do Motor': 20000,
        'Filtro de Combustível': 10000, 'Jogo de Velas de Ignição': 60000,
        'Fluido de Arrefecimento': 200000 } },
    { marca: /renault/i, modelo: /kwid|sandero|logan|duster|oroch|captur/i, itens: {
        'Óleo de Motor': 10000, 'Filtro de Óleo': 10000, 'Filtro de Ar do Motor': 10000,
        'Filtro de Combustível': 10000, 'Jogo de Velas de Ignição': 40000,
        'Fluido de Freio DOT4': 80000, 'Fluido de Arrefecimento': 80000 } },
    { marca: /nissan/i, modelo: /kicks|versa|march/i, itens: {
        'Óleo de Motor': 10000, 'Filtro de Óleo': 10000, 'Filtro de Ar do Motor': 20000,
        'Filtro de Combustível': 20000, 'Jogo de Velas de Ignição': 40000,
        'Fluido de Arrefecimento': 80000 } },
    { marca: /ford/i, modelo: /\\bka\\b/i, itens: {
        'Óleo de Motor': 10000, 'Filtro de Óleo': 10000, 'Filtro de Ar do Motor': 40000,
        'Filtro de Combustível': 10000, 'Jogo de Velas de Ignição': 40000,
        'Fluido de Arrefecimento': 160000 } },
    { marca: /toyota/i, modelo: /corolla|yaris|etios|hilux|sw4/i, itens: {
        'Óleo de Motor': 10000, 'Filtro de Óleo': 10000 } }
];
function planoFabricanteKm(veiculo, nomePeca) {
    if (!veiculo) return null;
    const plano = PLANO_FABRICANTE.find(p => p.marca.test(veiculo.marca || '') && p.modelo.test(veiculo.modelo || ''));
    if (!plano) return null;
    if (plano.itens[nomePeca]) return plano.itens[nomePeca];
    // Nome real da peça no catálogo difere do plano ("Óleo de Motor
    // (viscosidade do manual)" x "Óleo de Motor"): casa normalizado,
    // sem o parêntese e com do/de equivalentes.
    const norm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/\([^)]*\)/g, '').replace(/\b(do|de|da)\b/g, 'de').replace(/\s+/g, ' ').trim();
    const alvo = norm(nomePeca);
    const chave = Object.keys(plano.itens).find(k => norm(k) === alvo);
    return chave ? plano.itens[chave] : null;
}
