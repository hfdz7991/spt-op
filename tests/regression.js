#!/usr/bin/env node
// Uji regresi mesin hitung Simulasi SPT Tahunan PPh OP
// Pemakaian: node tests/regression.js [path/to/dist/index.html]
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const htmlPath = process.argv[2] || path.join(__dirname, '..', 'dist', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
if (!scriptMatch) {
  console.error('Tag <script> tidak ditemukan di', htmlPath);
  process.exit(1);
}
const js = scriptMatch[1];
const core = js.split('5. EVENT HANDLERS')[0];
const sharedHelpersBlock = '// 8b.' + ((js.split('// 8b. HELPER MURNI BERSAMA')[1] || '').split('// 8c. LAPORAN SIMULASI')[0] || '');
const countHelper = `
function countStandaloneCreditsForOwner(owner) {
  const cCount = state.taxCredits.filter((c) => c.owner === owner && taxCreditIsActive(c)).length;
  const fCount = state.foreignCredits.filter((f) => f.owner === owner && foreignCreditIsActive(f)).length;
  const s = state.selfPaidCredits[owner];
  let sCount = 0;
  if (s) {
    if (selfPaidPph25(s) > 0) sCount++;
    if (Math.max(0, Number(s.stpPph25) || 0) > 0) sCount++;
    if (Math.max(0, Number(s.pph24Refund) || 0) > 0) sCount++;
  }
  return cCount + fCount + sCount;
}
let compareNormaOverride = null;
`;

const stub = 'const document=new Proxy(function(){},{get:()=>document,apply:()=>document});';
const helpers = `
function reset(s,d=0){
  state.status=s;state.dependents=d;state.wifeRelatedBusiness=false;state.wifeIncomeSource='auto';
  state.bupots=[];state.businesses=[];state.taxCredits=[];state.foreignCredits=[];state.finalIncomes=[];
  state.zakatHusband=0;state.zakatWife=0;
  state.selfPaidCredits={husband:createEmptySelfPaid(),wife:createEmptySelfPaid()};
  nextId=1;
}
function bp(o,t,n,p,x={}){const b=createEmptyBupot(o);Object.assign(b,{bupotType:t,netoInput:n,pphInput:p},x);state.bupots.push(b);return b;}
function biz(o,k,s,g,x={}){const b=createEmptyBusiness(o);Object.assign(b,{kind:k,scheme:s,grossYear:g},x);state.businesses.push(b);return b;}
const R=[];
const eq=(n,a,e)=>R.push([n,a,e,a===e]);
const ok=(n,cond,detail='')=>R.push([n,cond?true:detail,true,!!cond]);
`;

const tests = `
// 1. Tarif Pasal 17 & PTKP & Pesangon Final
eq('tarif 60 jt', calcProgressiveTax(60e6).totalTax, 3000000);
eq('tarif 250 jt', calcProgressiveTax(250e6).totalTax, 31500000);
eq('tarif 500 jt', calcProgressiveTax(500e6).totalTax, 94000000);
eq('PTKP K/I/0', getPTKP('K/I', 0).amount, 112500000);
eq('pesangon 600 jt', computePesangonFinalTax(600e6), 87500000);

// 2. Kasus KK & MT dengan BPA2 + 2 BP21 non-final
reset('KK');
bp('husband', 'BPA2', 160e6, 9225000);
bp('wife', 'BPA2', 20e6, 0, { name: 'DINAS' });
bp('wife', 'BP21', 10000, 500);
bp('wife', 'BP21', 8000, 400);
let c = evaluateScenario();
eq('KK kasus pengguna: mode', c.mode, 'KK_MERGED');
eq('KK kasus pengguna: pajak', c.pphTerutang, 4127700);
eq('KK kasus pengguna: selisih', c.diff, -5098200);

reset('MT');
bp('husband', 'BPA2', 160e6, 9225000);
bp('wife', 'BPA2', 20e6, 0);
bp('wife', 'BP21', 10000, 500);
bp('wife', 'BP21', 8000, 400);
c = evaluateScenario();
eq('MT pajak suami', c.taxH, 3668700);
eq('MT pajak istri', c.taxW, 459000);

// 3. Usulan 1: Penentuan penghasilan istri final atau digabung pada KK
reset('KK');
bp('husband', 'BPA1', 160e6, 9225000);
bp('wife', 'BPA1', 20e6, 0);
eq('istri 1 BPA1 -> final', evaluateScenario().mode, 'KK_FINAL');

reset('KK');
bp('husband', 'BPA1', 160e6, 9225000);
bp('wife', 'BP21', 20e6, 500000);
eq('istri 1 BP21 non-final -> gabung', evaluateScenario().mode, 'KK_MERGED');

reset('KK');
bp('husband', 'BPA1', 160e6, 9225000);
bp('wife', 'BPA1', 20e6, 0);
bp('wife', 'SETOR', 0, 100000);
c = evaluateScenario();
eq('istri BPA1 + Penyetoran Sendiri -> final', c.mode, 'KK_FINAL');
eq('Penyetoran Sendiri istri tetap dikreditkan', c.diff, -100000);
eq('pphW pada KK_FINAL tidak tercampur SETOR', c.pphW, 0);

reset('KK');
bp('husband', 'BPA1', 160e6, 9225000);
bp('wife', 'BPA1', 10e6, 0, { name: 'PT A' });
bp('wife', 'BPA1', 10e6, 0, { name: 'PT B' });
eq('istri 2 pemberi kerja -> gabung', evaluateScenario().mode, 'KK_MERGED');

reset('KK');
bp('husband', 'BPA1', 160e6, 9225000);
bp('wife', 'BPA1', 20e6, 0, { name: 'PT A' });
bp('wife', 'BP21F', 100e6, 2500000, { name: 'PT A' });
c = evaluateScenario();
eq('istri 1 BPA1 + BP21 Final -> final (otomatis)', c.mode, 'KK_FINAL');
eq('BP21 Final istri tetap tercatat di bupotFinalTax', c.bupotFinalTax, 2500000);

// 4. Usulan 2: Pengurang iuran pensiun/JHT/JP pada mode bruto
reset('TK');
bp('husband', 'BPA1', 0, 0, { mode: 'bruto', brutoPerMonth: 12e6, months: 12, iuranPerMonth: 360000 });
eq('mode bruto memotong iuran JHT/JP (neto)', evaluateScenario().netoForTax, 133680000);

reset('TK');
bp('husband', 'BP21', 0, 0, { mode: 'bruto', brutoPerMonth: 10e6, months: 12, iuranPerMonth: 300000 });
eq('BP21 bukan pegawai tidak memotong iuran pensiun', evaluateScenario().netoForTax, 60000000);

// 5. Usulan 3: Cegah penghitungan ganda TER dan BPA1/BPA2
reset('TK');
bp('husband', 'TER', 100e6, 3e6, { name: 'PT X' });
bp('husband', 'BPA1', 100e6, 3e6, { name: 'PT X' });
c = evaluateScenario();
eq('TER + BPA1 sama pemberi kerja tidak dihitung ganda (neto)', c.netoForTax, 100000000);
eq('TER + BPA1 sama pemberi kerja tidak dihitung ganda (kredit)', c.kredit, 3000000);
eq('TER digantikan tercatat di supersededTer', c.supersededTer.length, 1);

reset('TK');
bp('husband', 'TER', 50e6, 1e6, { name: 'PT A' });
bp('husband', 'BPA1', 100e6, 3e6, { name: 'PT B' });
c = evaluateScenario();
eq('TER PT A + BPA1 PT B berbeda tetap dihitung keduanya', c.netoForTax, 150000000);
eq('TER PT A + BPA1 PT B tidak di-drop', c.supersededTer.length, 0);

// 6. Usulan 4: Pilihan eksplisit sumber penghasilan istri
reset('KK');
bp('husband', 'BPA1', 160e6, 9225000);
bp('wife', 'BPA1', 20e6, 0, { name: 'PT B' });
bp('wife', 'BP21F', 100e6, 2500000, { name: 'PT A' });
state.wifeIncomeSource = 'multi';
eq('wifeIncomeSource=multi memaksa gabung -> KK_MERGED', evaluateScenario().mode, 'KK_MERGED');

reset('KK');
bp('husband', 'BPA1', 160e6, 9225000);
bp('wife', 'BPA1', 10e6, 0, { name: 'PT A Cab 1' });
bp('wife', 'BPA1', 10e6, 0, { name: 'PT A Cab 2' });
state.wifeIncomeSource = 'single';
eq('wifeIncomeSource=single menimpa deteksi 2 kartu -> KK_FINAL', evaluateScenario().mode, 'KK_FINAL');

reset('KK');
bp('husband', 'BPA1', 160e6, 9225000);
biz('wife', 'bebas', 'nppn', 100e6, { klu: 'akuntan', zone: 'utama' });
state.wifeIncomeSource = 'single';
c = evaluateScenario();
eq('wifeIncomeSource=single bentrok dg usaha NPPN istri -> tetap KK_MERGED', c.mode, 'KK_MERGED');
eq('wifeSourceConflict bernilai true saat bentrok', c.wifeSourceConflict, true);

// 7. Usulan 5: Narasi perbandingan KK vs PH/MT saat KK_FINAL
reset('KK');
bp('husband', 'BPA1', 160e6, 9225000);
bp('wife', 'BPA1', 20e6, 0);
const cmp = computeStatusComparison(evaluateScenario());
ok('perbandingan KK_FINAL vs PH/MT menyebut PTKP istri', cmp && cmp.note.includes('PTKP istri') && !cmp.note.includes('kuota omzet'));

// 8. UMKM, MT kuota terpisah, NPPN, PPh 24 cap, PPh 25, dan omzet > Rp 4,8 M tahun berjalan
reset('TK');
biz('husband', 'usaha', 'final', 1.2e9);
eq('UMKM Rp1,2 M', evaluateScenario().finalTaxTotal, 3500000);

reset('MT');
biz('husband', 'usaha', 'final', 400e6);
biz('wife', 'usaha', 'final', 400e6);
eq('MT kuota Rp500 jt masing-masing', evaluateScenario().finalTaxTotal, 0);

reset('TK');
biz('husband', 'usaha', 'final', 5e9);
eq('UMKM > Rp 4,8 M di tahun berjalan tetap menghitung PPh final', evaluateScenario().finalTaxTotal, 22500000);

reset('TK');
biz('husband', 'bebas', 'nppn', 200e6, { klu: 'akuntan', zone: 'utama' });
eq('NPPN akuntan 50% bruto 200 jt -> neto 100 jt', evaluateScenario().netoForTax, 100000000);

reset('TK');
biz('husband', 'bebas', 'nppn', 200e6, { klu: 'hukum', zone: 'utama' });
eq('NPPN hukum zona 1 (51%) bruto 200 jt -> neto 102 jt', evaluateScenario().netoForTax, 102000000);

reset('TK');
bp('husband', 'BPA1', 150e6, 0);
state.foreignCredits.push({ ...createEmptyForeignCredit('husband'), country: 'SG', incomeType: 'dividen', netoLn: 50e6, taxPaidLn: 15e6 });
state.selfPaidCredits.husband.pph25Year = 1200000;
c = evaluateScenario();
const p25 = computePph25Data(c);
// Neto 200jt - PTKP 54jt = PKP 146jt -> PPh = 60jt*5% + 86jt*15% = 3jt + 12.9jt = 15.9jt
// PPh 24 max = round(50/146 * 15.9jt) = 5445205
eq('PPh 24 cap PMK 192/2018', c.creditDetailH.pph24, 5445205);
// PPh 25 tahun berikutnya tidak dikurangi PPh 25 dibayar sendiri tahun berjalan: (15.900.000 - 5.445.205) / 12 = 871233
eq('PPh 25 tahun berikutnya tidak dikurangi 10b', p25.monthly, 871233);

// 9. Perbaikan P1-P3 (Regulasi & Bug Audit)
// P1.2: familyTotalTax pada KK_FINAL mencakup PPh 21 Final istri
reset('KK');
bp('husband', 'BPA1', 100e6, 2075000);
bp('wife', 'BPA1', 60e6, 300000);
const cmpP12 = computeStatusComparison(evaluateScenario());
eq('P1.2 KK_FINAL familyTotalTax mencakup PPh 21 istri', cmpP12.simKK.familyTotalTax, 2375000);
eq('P1.2 PH familyTotalTax sama dengan KK_FINAL', cmpP12.simPH.familyTotalTax, 2375000);
eq('P1.2 selisih KK_FINAL vs PH = 0', cmpP12.diffTax, 0);

// P1.3: PTKP K/I tidak diberikan di KK_MERGED saat suami tanpa neto non-final
reset('KK');
biz('husband', 'usaha', 'final', 600e6);
bp('wife', 'BPA1', 50e6, 0, { name: 'PT A' });
bp('wife', 'BPA1', 50e6, 0, { name: 'PT B' });
c = evaluateScenario();
eq('P1.3 KK_MERGED suami tanpa neto non-final -> mode KK_MERGED', c.mode, 'KK_MERGED');
eq('P1.3 KK_MERGED suami tanpa neto non-final -> PTKP K/0', c.ptkp.code, 'K/0');
eq('P1.3 PTKP K/0 amount 58.500.000', c.ptkp.amount, 58500000);

// P2.1: Pemisahan tarif BP21F Pesangon vs Manfaat Pensiun/THT/JHT (PP 68/2009)
reset('TK');
bp('husband', 'BP21F', 0, 0, { mode: 'bruto', brutoPerMonth: 200e6 });
eq('P2.1 Pesangon 200 jt -> 17.500.000', evaluateScenario().bupotFinalTax, 17500000);

reset('TK');
bp('husband', 'BP21F_PENSIUN', 0, 0, { mode: 'bruto', brutoPerMonth: 200e6 });
eq('P2.1 Manfaat Pensiun/JHT 200 jt -> 7.500.000', evaluateScenario().bupotFinalTax, 7500000);

// P2.2: BP21 Bukan Pegawai non-kumulatif per masa (PMK 168/2023)
reset('TK');
bp('husband', 'BP21', 0, 0, { mode: 'bruto', brutoPerMonth: 15e6, months: 12 });
c = evaluateScenario();
eq('P2.2 BP21 bruto 15jt x 12 -> neto DPP 90jt', c.netoForTax, 90000000);
eq('P2.2 BP21 non-kumulatif PPh 21 = 4.500.000', c.kredit, 4500000);

// P2.3: DIGUNG 0,5% (PMK 37/2025)
reset('TK');
bp('husband', 'DIGUNG', 0, 0, { mode: 'bruto', brutoPerMonth: 100e6 });
c = evaluateScenario();
eq('P2.3 DIGUNG 100jt -> estimasi PPh 0,5% = 500.000', c.kredit, 500000);

// P2.4: Agregasi PPh Pasal 24 per negara (PMK 192/2018)
reset('TK');
bp('husband', 'BPA1', 300e6, 0);
state.foreignCredits.push({ ...createEmptyForeignCredit('husband'), country: 'Singapura', incomeType: 'dividen', netoLn: 100e6, taxPaidLn: 25e6 });
state.foreignCredits.push({ ...createEmptyForeignCredit('husband'), country: 'singapura ', incomeType: 'bunga', netoLn: 100e6, taxPaidLn: 5e6 });
c = evaluateScenario();
// Total Neto = 500jt, PTKP 54jt -> PKP = 446jt
// PPh Terutang = 60jt*5% + 190jt*15% + 196jt*25% = 3jt + 28.5jt + 49jt = 80.5jt
// Batas negara Singapura = round(200/446 * 80.5jt) = 36.098.655 > total pajak LN 30jt -> diakui penuh 30jt!
// (Sebelumnya per-kartu: dividen 100/446*80.5jt = 18.049.327 + bunga 5jt = 23.049.327, salah!)
eq('P2.4 PPh 24 agregasi Singapura diakui penuh 30jt', c.creditDetailH.pph24, 30000000);

// P2.5: Kerugian usaha dalam negeri pembukuan (horizontal set-off)
reset('TK');
bp('husband', 'BPA1', 200e6, 0);
biz('husband', 'usaha', 'pembukuan', 100e6, { costMode: 'biaya', costYear: 150e6 });
c = evaluateScenario();
eq('P2.5 rugi pembukuan -50jt mengurangi neto DN -> 150jt', c.netoForTax, 150000000);

reset('TK');
bp('husband', 'BPA1', 200e6, 0);
biz('husband', 'usaha', 'pembukuan', 0, { costMode: 'neto', netoYear: 40e6, isLoss: true });
c = evaluateScenario();
eq('P2.5 rugi fiskal langsung -40jt mengurangi neto DN -> 160jt', c.netoForTax, 160000000);

// P2.6: Presisi uji batas Rp 4,8 Miliar (> vs >= dan pemisahan pekerjaan bebas)
reset('TK');
biz('husband', 'usaha', 'final', 4.8e9);
let bizInfo = getAggregateBizInfo();
eq('P2.6 UMKM tepat 4,8M -> overUmkmLimit false', bizInfo.overUmkmLimit, false);
eq('P2.6 UMKM tepat 4,8M -> buildGuardrailHtml kosong (tidak error)', buildGuardrailHtml(bizInfo), '');

reset('TK');
biz('husband', 'bebas', 'nppn', 4.8e9);
bizInfo = getAggregateBizInfo();
eq('P2.6 NPPN tepat 4,8M -> overNppnLimit true', bizInfo.overNppnLimit, true);
ok('P2.6 NPPN tepat 4,8M -> muncul alert wajib pembukuan', buildGuardrailHtml(bizInfo).includes('wajib menyelenggarakan Pembukuan'));

reset('TK');
biz('husband', 'usaha', 'final', 4e9);
biz('husband', 'bebas', 'nppn', 1e9);
bizInfo = getAggregateBizInfo();
eq('P2.6 UMKM 4M + Bebas NPPN 1M -> grossUsahaOnly 4M (overUmkmLimit false)', bizInfo.overUmkmLimit, false);
eq('P2.6 UMKM 4M + Bebas NPPN 1M -> grossTotal 5M (overNppnLimit true)', bizInfo.overNppnLimit, true);

// P3.3: computeSchemeComparison menggabungkan catatan hasPembukuan tanpa menimpa kesimpulan
reset('TK');
biz('husband', 'usaha', 'final', 1e9);
biz('husband', 'usaha', 'pembukuan', 500e6, { costMode: 'biaya', costYear: 400e6 });
const scCmp = computeSchemeComparison(evaluateScenario(), 50);
ok('P3.3 note tetap memuat kesimpulan perbandingan + catatan Pembukuan', scCmp && scCmp.note.includes('lebih hemat') && scCmp.note.includes('Pembukuan'));

// P4: Form PPh Final Pasal 4(2) & Lainnya (Lampiran 2 Bagian A) tidak memengaruhi PKP/kredit/KK_FINAL
reset('KK');
bp('husband', 'BPA1', 150e6, 7e6);
bp('wife', 'BPA1', 100e6, 2e6);
state.finalIncomes.push({ ...createEmptyFinalIncome('husband'), incomeType: 'bunga_deposito', grossAmount: 40e6, ratePct: 20 });
state.finalIncomes.push({ ...createEmptyFinalIncome('husband'), incomeType: 'sewa_tanah', grossAmount: 60e6, ratePct: 10 });
state.finalIncomes.push({ ...createEmptyFinalIncome('wife'), incomeType: 'saham_bei', grossAmount: 200e6, ratePct: 0.1 });
c = evaluateScenario();
eq('P4 PPh Final Pasal 4(2) tidak mengubah PKP', c.pkp, 91500000);
eq('P4 PPh Final Pasal 4(2) tidak menggugurkan KK_FINAL istri', c.mode, 'KK_FINAL');
eq('P4 PPh Final Pasal 4(2) total DPP = 300 jt', c.otherFinalGross, 300000000);
eq('P4 PPh Final Pasal 4(2) total pajak = 14,2 jt (8jt + 6jt + 200rb)', c.otherFinalTaxTotal, 14200000);
eq('P4 familyTotalTax mencakup Pasal 17 + PPh istri + PPh Final 4(2)', c.familyTotalTax, c.pphTerutang + c.pphW + 14200000);

// P4.2: PPh Final setor sendiri belum lunas tercatat selisih di otherFinalDiff, tetap tidak masuk PPh 29
reset('TK');
state.finalIncomes.push({ ...createEmptyFinalIncome('husband'), incomeType: 'pengalihan_tanah', grossAmount: 500e6, ratePct: 2.5, paidBySelf: true, taxPaid: 10e6 });
c = evaluateScenario();
eq('P4.2 PHTB 500 jt x 2,5% = 12,5 jt', c.otherFinalTaxTotal, 12500000);
eq('P4.2 Kurang setor PPh Final setor sendiri = 2,5 jt', c.otherFinalDiff, 2500000);
eq('P4.2 PPh 29 Pasal 17 tetap 0', c.diff, 0);

R.forEach(r => console.log((r[3] ? 'LULUS ' : 'GAGAL ') + r[0] + '  (hasil=' + r[1] + ', harapan=' + r[2] + ')'));
const passed = R.filter(r => r[3]).length;
console.log('\\n' + passed + '/' + R.length + ' lulus');
if (passed !== R.length) process.exit(1);
`;

vm.runInNewContext(stub + core + countHelper + sharedHelpersBlock + helpers + tests, { console, Math, Number, JSON, Infinity, Set, process });
